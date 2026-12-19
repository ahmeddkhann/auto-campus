import "server-only";

import { z } from "zod";

import {
  judgeApplicants,
  unfairRule,
  type ApplicantFacts,
  type Judgement,
} from "@/lib/admissions/judge";
import { ageOn, createPlacer, documentKind } from "@/lib/admissions/placement";
import { explainAiError, openAi } from "@/lib/ai/open";
import { callTool } from "@/lib/ai/tools/call";
import { listAdmissions } from "@/lib/dal/admissions";
import { listClassesWithSections } from "@/lib/dal/classes";
import { confirmAction } from "@/lib/services/ai-actions";
import { done, fail, invalid, requireRole, type Actor } from "@/lib/services/core";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";

/** More at once would make the AI slower and less careful. */
export const REVIEW_LIMIT = 30;

const requestSchema = z.object({
  rules: z.string().trim().min(1, "Write your rules first").max(2000),
  class_id: z.union([z.literal(""), z.uuid()]).optional(),
});

export type Suggestion = Judgement & {
  id: string;
  name: string;
  class: string;
  age: number | null;
  sections: { id: string; label: string }[];
  section_id: string;
  roll_number: string;
};

/**
 * Suggests what to do with each waiting application. Saves nothing.
 *
 * The AI only compares facts with the admin's rules. The app works out ages,
 * checks the ages of the class, and picks sections and roll numbers.
 */
export async function reviewApplications(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid request.");
  const { rules, class_id } = parsed.data;
  const unfair = unfairRule(rules);
  if (unfair) return fail(unfair);

  const [waiting, classes, students] = await Promise.all([
    listAdmissions({ status: "pending", classId: class_id || undefined }),
    listClassesWithSections(),
    allRows((from, to) =>
      createSupabaseAdmin()
        .from("students")
        .select("id, roll_number, section_id, status")
        .order("id")
        .range(from, to)
    ),
  ]);
  if (waiting.length === 0) return fail("There are no waiting applications.");
  // Who applied first is looked at first, and gets a place first.
  const oldest = waiting.toReversed().slice(0, REVIEW_LIMIT);

  const today = new Date().toISOString().slice(0, 10);
  const classOf = new Map(classes.map((row) => [row.id, row]));
  const facts: ApplicantFacts[] = oldest.map((row, index) => {
    const applied = classOf.get(row.class_id);
    const documents = (Array.isArray(row.documents) ? row.documents : []) as { name?: string }[];
    return {
      applicant: `Applicant ${index + 1}`,
      age: ageOn(row.date_of_birth, today),
      class: applied?.name ?? "",
      class_ages: `${applied?.min_age ?? "any"} to ${applied?.max_age ?? "any"}`,
      previous_school: row.previous_school?.trim().slice(0, 100) || null,
      documents: documents.map((document) => documentKind(document.name ?? "")),
    };
  });

  let judgements: Map<string, Judgement>;
  try {
    const { model } = await openAi("admission_review", { userId: actor.userId });
    judgements = await judgeApplicants(model, rules, facts);
  } catch (error) {
    return fail(await explainAiError(error));
  }

  const taken = students.map((row) => row.roll_number);
  const placers = new Map(
    classes.map((row) => [
      row.id,
      createPlacer(
        row.sections.map((section) => {
          const inside = students.filter((student) => student.section_id === section.id);
          return {
            id: section.id,
            name: section.name,
            capacity: section.capacity,
            students: inside.filter((student) => student.status === "active").length,
            rollNumbers: inside.map((student) => student.roll_number),
          };
        }),
        taken
      ),
    ])
  );

  const suggestions = oldest.map((row, index): Suggestion => {
    const { applicant, age } = facts[index];
    const applied = classOf.get(row.class_id);
    let { decision, reason } = judgements.get(applicant)!;

    // The ages of the class are the app's to check, whatever the AI says.
    const { min_age = null, max_age = null } = applied ?? {};
    if (decision === "approve" && (min_age || max_age)) {
      if (age === null) {
        [decision, reason] = ["review", "The date of birth is missing, so the age cannot be checked."];
      } else if ((min_age && age < min_age) || (max_age && age > max_age)) {
        [decision, reason] = [
          "review",
          `Age ${age} is outside the ages of this class (${min_age ?? "any"} to ${max_age ?? "any"}).`,
        ];
      }
    }
    const place = decision === "approve" ? placers.get(row.class_id)?.() : undefined;
    if (decision === "approve" && !place) {
      [decision, reason] = ["review", "This class has no section with a free place."];
    }
    return {
      id: row.id,
      name: row.student_name,
      class: applied?.name ?? "",
      age,
      decision,
      reason,
      sections: (applied?.sections ?? []).map(({ id, name }) => ({ id, label: name })),
      section_id: place?.section_id ?? "",
      roll_number: place?.roll_number ?? "",
    };
  });
  return done("", [], { suggestions, left: waiting.length - oldest.length });
}

const decisionsSchema = z
  .array(
    z.discriminatedUnion("decision", [
      z.object({
        decision: z.literal("approve"),
        id: z.uuid(),
        section_id: z.uuid("Pick a section for everyone you approve"),
        roll_number: z.string().trim().min(1, "Enter a roll number for everyone you approve"),
      }),
      z.object({
        decision: z.literal("reject"),
        id: z.uuid(),
        rejection_reason: z.string().trim().min(1, "Enter a reason for everyone you reject"),
      }),
    ])
  )
  .min(1, "Choose approve or reject for at least one application")
  .max(REVIEW_LIMIT);

/**
 * Carries out what the admin confirmed, with the same tools and functions as
 * everywhere else. Each one is in the action log. One that fails does not stop
 * the others.
 */
export async function applyDecisions(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = decisionsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid decisions.");

  const changed = new Set<string>();
  const outcomes: { id: string; ok: boolean; message: string }[] = [];
  for (const { decision, ...values } of parsed.data) {
    const proposed = await callTool(actor, `${decision}_admission`, values, {
      source: "admission_review",
    });
    const result = proposed.ok
      ? await confirmAction(actor, {
          id: (proposed.data as { action_id: string }).action_id,
        })
      : fail(proposed.error);
    for (const page of result.changed) if (typeof page === "string") changed.add(page);
    outcomes.push({
      id: values.id,
      ok: result.ok,
      message: result.ok ? result.message : result.error,
    });
  }
  return done("", [...changed], { outcomes });
}
