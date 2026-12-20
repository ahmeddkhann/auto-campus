import "server-only";

import type { UserContent } from "ai";

import { PROVIDERS } from "@/lib/ai/catalogue";
import { explainAiError, openAi } from "@/lib/ai/open";
import { loadRecord, textAt } from "@/lib/ai/tools/records";
import { getAiSettings } from "@/lib/dal/ai";
import { getDocumentText, getOwnDocument } from "@/lib/dal/documents";
import { getPaper, listSubjectMarks } from "@/lib/dal/papers";
import {
  generatePaperSchema,
  MATERIAL_MAX_BYTES,
  MATERIAL_TYPES,
  totalMarks,
  updatePaperSchema,
} from "@/lib/papers/questions";
import { writePaper } from "@/lib/papers/write";
import { done, fail, invalid, type Actor } from "@/lib/services/core";
import { assignmentProblem, NO_TEACHER, teacherIdOf } from "@/lib/services/teacher";
import { createTest } from "@/lib/services/tests";
import {
  createMaterialUpload,
  downloadMaterial,
  removeMaterial,
} from "@/lib/storage/study-material";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { contentMatchesType } from "@/lib/utils/file-type";
import { plainError } from "@/lib/utils/plain-messages";

const WEAK_PERCENT = 50;
/** About 100 pages. More would cost a lot and often not fit. */
const MAX_TEXT = 300_000;
const NOT_FOUND = "Paper not found.";

/** Finds students below half marks in a subject, and their weakest topics. */
export async function findWeakTopics(
  actor: Actor,
  { section_id, subject_id }: { section_id: string; subject_id: string }
) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  const problem = await assignmentProblem(teacherId, section_id, subject_id);
  if (problem) return fail(problem);

  const marks = await listSubjectMarks(teacherId, section_id, subject_id);
  const percentBy = <K>(rows: typeof marks, keyOf: (row: (typeof marks)[number]) => K) => {
    const sums = new Map<K, { marks: number; outOf: number }>();
    for (const row of rows) {
      const sum = sums.get(keyOf(row)) ?? { marks: 0, outOf: 0 };
      sum.marks += row.marks;
      sum.outOf += row.outOf;
      sums.set(keyOf(row), sum);
    }
    return [...sums]
      .filter(([, sum]) => sum.outOf > 0 && sum.marks * 100 < WEAK_PERCENT * sum.outOf)
      .map(([key, sum]) => ({ key, percent: Math.floor((sum.marks / sum.outOf) * 1000) / 10 }))
      .sort((a, b) => a.percent - b.percent);
  };

  const names = new Map(marks.map(({ student }) => [student.id, student.full_name]));
  const weak = percentBy(marks, (row) => row.student.id);
  const weakIds = new Set(weak.map((row) => row.key));
  const topics = percentBy(
    marks.filter((row) => row.topic && weakIds.has(row.student.id)),
    (row) => row.topic!
  );
  return done("", [], {
    students: weak.map(({ key, percent }) => ({ student: names.get(key)!, percent })),
    topics: topics.slice(0, 5).map(({ key, percent }) => ({ topic: key, percent })),
    has_marks: marks.length > 0,
  });
}

type Material = { error: string } | { content: UserContent & object };

function textMaterial(text: string): Material {
  if (!text) return { error: "The file is empty." };
  if (text.length > MAX_TEXT) {
    return { error: "The text is too long. Please use one chapter at a time." };
  }
  return { content: [{ type: "text", text: `<study_material>\n${text}\n</study_material>` }] };
}

/** The same for one of the teacher's own documents, which was read before. */
async function readOwnDocument(actor: Actor, id: string): Promise<Material> {
  const document = await getOwnDocument(actor.userId, id);
  if (!document) return { error: "Document not found." };
  if (document.status !== "ready") {
    return { error: "This document is not ready yet. Please look under My documents." };
  }
  return textMaterial(await getDocumentText(id));
}

/** Says what is wrong with the file, or turns it into input for the AI. */
async function readMaterial(path: string): Promise<Material> {
  const file = await downloadMaterial(path);
  if (!file) return { error: "The file did not arrive. Please try again." };
  if (file.size === 0) return { error: "The file is empty." };
  const type = MATERIAL_TYPES[file.type];
  if (!type) return { error: "The file must be a PDF, JPG, PNG or plain text file." };
  if (file.size > MATERIAL_MAX_BYTES) return { error: "The file must be 10 MB or smaller." };
  if (!(await contentMatchesType(file))) {
    return { error: "The file's content does not match its type." };
  }

  if (!type.needs) return textMaterial((await file.text()).trim());

  const { provider, level } = await getAiSettings();
  if (provider && !PROVIDERS[provider].models[level].reads.includes(type.needs)) {
    return {
      error: `The AI model the school uses cannot read ${type.needs === "pdf" ? "PDF files" : "pictures"}. Please use another kind of file, or ask an admin to pick another model.`,
    };
  }
  return {
    content: [
      { type: "text", text: "The study material is in the attached file." },
      { type: "file", data: new Uint8Array(await file.arrayBuffer()), mediaType: file.type },
    ],
  };
}

/** Returns where the browser sends the study material for a new paper. */
export async function startMaterial(actor: Actor, input: { type: unknown; size: unknown }) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  if (typeof input.type !== "string" || !Object.hasOwn(MATERIAL_TYPES, input.type)) {
    return fail("The file must be a PDF, JPG, PNG or plain text file.");
  }
  if (!(Number(input.size) > 0)) return fail("The file is empty.");
  if (Number(input.size) > MATERIAL_MAX_BYTES) {
    return fail("The file must be 10 MB or smaller.");
  }
  const upload = await createMaterialUpload(teacherId, input.type);
  return upload ? done("", [], upload) : fail("The upload could not start. Please try again.");
}

/** Whether this is a file the teacher just sent, and no paper has it yet. */
async function isNewMaterial(teacherId: string, path: string) {
  const [folder, name, ...rest] = path.split("/");
  if (folder !== teacherId || !/^[0-9a-f-]{36}\.[a-z]+$/.test(name ?? "") || rest.length > 0) {
    return false;
  }
  const { data, error } = await createSupabaseAdmin()
    .from("generated_papers")
    .select("id")
    .eq("source_path", path)
    .limit(1);
  return !error && data.length === 0;
}

/**
 * Writes a paper with AI and saves it for the teacher to check and change.
 * The study material is one of the teacher's own documents, or the file at
 * `path`, sent to the address from `startMaterial`.
 */
export async function generatePaper(actor: Actor, input: unknown, path: string | null = null) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  if (path && !(await isNewMaterial(teacherId, path))) {
    return fail("Please choose the file again.");
  }
  let result: Awaited<ReturnType<typeof writeAndSave>> | undefined;
  try {
    result = await writeAndSave(actor, teacherId, input, path);
    return result;
  } finally {
    // A failed attempt leaves no file behind.
    if (!result?.ok) await removeMaterial(path);
  }
}

async function writeAndSave(
  actor: Actor,
  teacherId: string,
  input: unknown,
  path: string | null
) {
  const parsed = generatePaperSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid paper.");
  const { section_id, subject_id, source, document_id, topic, difficulty, mix } = parsed.data;
  const problem = await assignmentProblem(teacherId, section_id, subject_id);
  if (problem) return fail(problem);

  if (source === "document" && !path && !document_id) return fail("Choose a file first.");
  const material =
    source !== "document"
      ? null
      : path
        ? await readMaterial(path)
        : await readOwnDocument(actor, document_id!);
  if (material && "error" in material) return fail(material.error);

  const [section, subject] = await Promise.all([
    loadRecord("section", section_id),
    loadRecord("subject", subject_id),
  ]);
  const task = [
    `Write a question paper for ${textAt(section, "classes.name")}, subject ${textAt(subject, "name")}. Difficulty: ${difficulty}.`,
    topic && `<topic>${topic}</topic>`,
    source === "weak_students" &&
      "The paper is practice for students who find this hard. Start with the basics and get harder in small steps.",
    material &&
      "Use only what the study material teaches. Every question must be answerable from it.",
  ]
    .filter(Boolean)
    .join("\n");

  let paper: Awaited<ReturnType<typeof writePaper>>;
  try {
    const { model } = await openAi("papers", { userId: actor.userId });
    paper = await writePaper(model, { task, mix, material: material?.content });
  } catch (error) {
    return fail(await explainAiError(error));
  }

  const { data, error } = await createSupabaseAdmin()
    .from("generated_papers")
    .insert({
      teacher_id: teacherId,
      section_id,
      subject_id,
      source,
      source_path: material ? path : null,
      topic: topic || null,
      title: paper.title || topic || "Question paper",
      questions: paper.questions,
      total_marks: totalMarks(paper.questions),
    })
    .select("id")
    .single();
  if (error) return fail(plainError(error));
  return done("Paper created.", ["/teacher/papers"], { id: data.id });
}

export async function updatePaper(actor: Actor, input: unknown) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  const parsed = updatePaperSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid paper.");
  const { paper_id, title, questions } = parsed.data;
  const paper = await getPaper(paper_id, teacherId);
  if (!paper) return fail(NOT_FOUND);

  const total = totalMarks(questions);
  if (paper.test_id && total !== Number(paper.total_marks)) {
    return fail(
      `This paper is saved as a test of ${Number(paper.total_marks)} marks, so its total must stay the same. It is ${total} now.`
    );
  }
  const { error } = await createSupabaseAdmin()
    .from("generated_papers")
    .update({ title, questions, total_marks: total, updated_at: new Date().toISOString() })
    .eq("id", paper_id)
    .eq("teacher_id", teacherId);
  if (error) return fail(plainError(error));
  return done("Paper saved.", ["/teacher/papers", `/teacher/papers/${paper_id}`]);
}

/** Makes a normal test from the paper, so that marks can be entered. */
export async function savePaperAsTest(
  actor: Actor,
  { paper_id, test_date }: { paper_id: string; test_date?: string }
) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  const paper = await getPaper(paper_id, teacherId);
  if (!paper) return fail(NOT_FOUND);
  if (paper.test_id) return fail("This paper is already saved as a test.");

  const result = await createTest(actor, {
    title: paper.title,
    section_id: paper.section_id,
    subject_id: paper.subject_id,
    total_marks: Number(paper.total_marks),
    test_date,
    topic: paper.topic?.slice(0, 200) ?? "",
  });
  if (!result.ok) return result;

  const supabase = createSupabaseAdmin();
  // Only the first of two clicks finds the paper without a test.
  const { data, error } = await supabase
    .from("generated_papers")
    .update({ test_id: result.data.id })
    .eq("id", paper_id)
    .eq("teacher_id", teacherId)
    .is("test_id", null)
    .select("id");
  if (error || data.length === 0) {
    await supabase.from("tests").delete().eq("id", result.data.id);
    return fail(error ? plainError(error) : "This paper is already saved as a test.");
  }
  return done(
    "Saved as a test.",
    [...result.changed, "/teacher/papers", `/teacher/papers/${paper_id}`],
    result.data
  );
}

export async function deletePaper(actor: Actor, { paper_id }: { paper_id: string }) {
  const teacherId = await teacherIdOf(actor);
  if (!teacherId) return fail(NO_TEACHER);
  const { data, error } = await createSupabaseAdmin()
    .from("generated_papers")
    .delete()
    .eq("id", paper_id)
    .eq("teacher_id", teacherId)
    .select("source_path")
    .maybeSingle();
  if (error) return fail(plainError(error));
  if (!data) return fail(NOT_FOUND);
  await removeMaterial(data.source_path);
  return done("Paper deleted.", ["/teacher/papers"]);
}
