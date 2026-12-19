import "server-only";

import type { z } from "zod";

import type { Actor, ServiceResult } from "@/lib/services/core";

/**
 * Who is using the tools. Staff are the same `Actor` the services know.
 * - parent: proven to be the guardian of `studentIds`, and of nobody else
 * - visitor: anyone on the website
 * - automation: n8n, which may only use the tools on its own short list
 */
export type Caller =
  | Actor
  | { role: "parent"; studentIds: string[] }
  | { role: "visitor" }
  | { role: "automation" };

/** Tools that belong together, so the agent can load one area at a time. */
export const TOOL_GROUPS = {
  people: "Students, teachers, support staff and the principal",
  classes: "Classes, sections, subjects and head teachers",
  money: "Fees, fines, scholarships, salaries, expenses and vehicles",
  attendance: "Attendance of teachers and students",
  admissions: "Admission applications",
  reports:
    "The financial report, and lists across the school: attendance, marks, unpaid fees, fines, students, teachers",
  documents:
    "Documents the school uploaded: rules, policies, how fees and transport work, holidays, staff guidelines",
  website: "The public website and your own profile",
  teaching: "A teacher's own sections, tests, exams and marks",
  family: "A parent's own children",
} as const;
export type ToolGroup = keyof typeof TOOL_GROUPS;

/** What a person sees before they confirm. Holds real names, unlike AI text. */
export type Preview = {
  title: string;
  details: { label: string; value: string; before?: string }[];
  /** One line per person or row, when there are several. */
  items?: string[];
  warning?: string;
};

/** A value only a person may type. It is never stored or shown to the AI. */
export type Secret = { field: string; label: string; minLength: number };

type Base = {
  name: string;
  group: ToolGroup;
  description: string;
  roles: Caller["role"][];
  input: z.ZodObject;
};

export type ReadTool = Base & {
  kind: "read";
  run: (caller: Caller, input: Record<string, unknown>) => Promise<unknown>;
};

export type Service = (
  actor: Actor,
  input: never
) => Promise<ServiceResult<unknown>>;

export type Prepared =
  | { input: Record<string, unknown>; preview: Preview }
  | { error: string };

export type ChangeTool = Base & {
  kind: "change";
  /** The shared function this tool runs. */
  service: Service;
  /** Works out exactly what will happen, without changing anything. */
  prepare: (actor: Actor, input: Record<string, unknown>) => Promise<Prepared>;
  /** Runs what `prepare` returned and a person confirmed. */
  run: (
    actor: Actor,
    input: Record<string, unknown>
  ) => Promise<ServiceResult<unknown>>;
  secret?: Secret;
};

export type Tool = ReadTool | ChangeTool;
