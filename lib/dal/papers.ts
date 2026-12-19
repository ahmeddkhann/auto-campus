import "server-only";

import { questionSchema, type Question } from "@/lib/papers/questions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const COLUMNS =
  "id, title, topic, total_marks, source, source_path, test_id, section_id, subject_id, created_at, subjects(name), sections(name, classes(name))";

export async function listPapers(teacherId: string) {
  const { data, error } = await createSupabaseAdmin()
    .from("generated_papers")
    .select(COLUMNS)
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

/** One paper, only when it belongs to this teacher. */
export async function getPaper(paperId: string, teacherId: string) {
  const { data, error } = await createSupabaseAdmin()
    .from("generated_papers")
    .select(`${COLUMNS}, questions`)
    .eq("id", paperId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const questions: Question[] = questionSchema.array().parse(data.questions);
  return { ...data, questions };
}

/** Marks in the teacher's own tests and exams for one section and subject. */
export async function listSubjectMarks(
  teacherId: string,
  sectionId: string,
  subjectId: string
) {
  const supabase = createSupabaseAdmin();
  const student = "students(id, full_name, status)";
  const [tests, exams] = await Promise.all([
    supabase
      .from("tests")
      .select(`topic, total_marks, test_marks(obtained_marks, ${student})`)
      .eq("teacher_id", teacherId)
      .eq("section_id", sectionId)
      .eq("subject_id", subjectId),
    supabase
      .from("exams")
      .select(`exam_marks(obtained_marks, total_marks, subject_id, ${student})`)
      .eq("teacher_id", teacherId)
      .eq("section_id", sectionId),
  ]);
  if (tests.error) throw tests.error;
  if (exams.error) throw exams.error;

  return [
    ...tests.data.flatMap((test) =>
      test.test_marks.map((mark) => ({
        topic: test.topic?.trim() || null,
        marks: Number(mark.obtained_marks),
        outOf: Number(test.total_marks),
        student: mark.students,
      }))
    ),
    ...exams.data.flatMap((exam) =>
      exam.exam_marks
        .filter((mark) => mark.subject_id === subjectId)
        .map((mark) => ({
          topic: null,
          marks: Number(mark.obtained_marks),
          outOf: Number(mark.total_marks),
          student: mark.students,
        }))
    ),
  ].filter((mark) => mark.student?.status === "active");
}
