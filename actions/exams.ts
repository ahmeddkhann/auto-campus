"use server";

import { redirect } from "next/navigation";

import { teacherActor } from "@/lib/dal/auth";
import * as exams from "@/lib/services/exams";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function createExam(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await exams.createExam(await teacherActor(), {
    title: formData.get("title"),
    section_id: formData.get("section_id"),
    academic_year: formData.get("academic_year") || "",
  });
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect(`/teacher/exams/${result.data.id}`);
}

export async function saveExamMarks(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await exams.saveExamMarks(await teacherActor(), {
      exam_id: String(formData.get("exam_id") ?? ""),
      entries: formData.getAll("entry_key").map((value) => {
        const key = String(value);
        const [student_id, subject_id] = key.split("::");
        return {
          student_id,
          subject_id,
          total_marks: formData.get(`total_${key}`),
          obtained_marks: formData.get(`obtained_${key}`),
        };
      }),
    })
  );
}
