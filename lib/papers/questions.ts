import { z } from "zod";

/** The questions of a paper. Safe for client use. */
export const QUESTION_TYPES = ["mcq", "short", "long"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  short: "Short questions",
  long: "Long questions",
};

export const MAX_QUESTIONS = 40;

const marks = z
  .number()
  .positive("Marks must be more than 0")
  .max(100, "Marks for one question can be 100 at most")
  .multipleOf(0.5, "Marks can be whole or half numbers");

export const questionSchema = z
  .object({
    type: z.enum(QUESTION_TYPES),
    text: z.string().trim().min(1, "Every question needs a text").max(3000),
    /** Only for multiple choice. */
    options: z
      .array(z.string().trim().min(1, "Every option needs a text").max(500))
      .max(6),
    /** Which option is right, counted from 0. Null for other types. */
    correct: z.number().int().min(0).nullable(),
    /** The model answer, for the answer key. */
    answer: z.string().trim().max(5000),
    marks,
  })
  .superRefine((question, context) => {
    if (question.type !== "mcq") return;
    if (question.options.length < 2) {
      context.addIssue({ code: "custom", message: "A multiple choice question needs at least 2 options" });
    } else if (question.correct === null || question.correct >= question.options.length) {
      context.addIssue({ code: "custom", message: "Pick the right option of every multiple choice question" });
    }
  });
export type Question = z.infer<typeof questionSchema>;

export const updatePaperSchema = z.object({
  paper_id: z.uuid(),
  title: z.string().trim().min(1, "Title is required").max(200),
  questions: z
    .array(questionSchema)
    .min(1, "A paper needs at least one question")
    .max(MAX_QUESTIONS, `A paper can have ${MAX_QUESTIONS} questions at most`),
});

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

/** How many questions of one type, and the marks for each. */
const part = z.object({
  count: z.number().int("Enter whole numbers of questions").min(0).max(MAX_QUESTIONS),
  marks,
});

export const generatePaperSchema = z
  .object({
    section_id: z.uuid("Select a section"),
    subject_id: z.uuid("Select a subject"),
    source: z.enum(["topic", "weak_students", "document"]),
    /** One of the teacher's own documents, instead of a new file. */
    document_id: z.uuid().optional(),
    topic: z.string().trim().max(300),
    difficulty: z.enum(DIFFICULTIES),
    mix: z.object({ mcq: part, short: part, long: part }),
  })
  .superRefine(({ source, topic, mix }, context) => {
    const count = countOf(mix);
    if (count < 1 || count > MAX_QUESTIONS) {
      context.addIssue({ code: "custom", message: `Choose 1 to ${MAX_QUESTIONS} questions in total` });
    }
    if (source !== "document" && !topic) {
      context.addIssue({ code: "custom", message: "Enter the topic of the paper" });
    }
  });
export type Mix = z.infer<typeof generatePaperSchema>["mix"];

export function countOf(mix: Mix) {
  return QUESTION_TYPES.reduce((sum, type) => sum + mix[type].count, 0);
}

export function marksOfMix(mix: Mix) {
  return QUESTION_TYPES.reduce((sum, type) => sum + mix[type].count * mix[type].marks, 0);
}

export function totalMarks(questions: { marks: number }[]) {
  return questions.reduce((sum, question) => sum + question.marks, 0);
}

/** A, B, C... */
export const optionLetter = (index: number) => String.fromCharCode(65 + index);

/** Upload limits. The bucket `study-material` has the same ones. */
export const MATERIAL_MAX_BYTES = 10 * 1024 * 1024;
export const MATERIAL_TYPES: Record<string, { extension: string; needs?: "image" | "pdf" }> = {
  "application/pdf": { extension: "pdf", needs: "pdf" },
  "image/jpeg": { extension: "jpg", needs: "image" },
  "image/png": { extension: "png", needs: "image" },
  "text/plain": { extension: "txt" },
};
