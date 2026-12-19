"use server";

import { redirect } from "next/navigation";

import { teacherActor } from "@/lib/dal/auth";
import * as tests from "@/lib/services/tests";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function createTest(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const result = await tests.createTest(await teacherActor(), {
    title: formData.get("title"),
    section_id: formData.get("section_id"),
    subject_id: formData.get("subject_id"),
    total_marks: formData.get("total_marks"),
    test_date: formData.get("test_date") || "",
    topic: formData.get("topic") || "",
  });
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect(`/teacher/tests/${result.data.id}`);
}

export async function updateTest(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await tests.updateTest(await teacherActor(), {
      test_id: String(formData.get("test_id") ?? ""),
      title: formData.get("title"),
      total_marks: formData.get("total_marks"),
      test_date: formData.get("test_date") || "",
    })
  );
}

export async function saveTestMarks(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await tests.saveTestMarks(await teacherActor(), {
      test_id: String(formData.get("test_id") ?? ""),
      entries: formData.getAll("student_id").map((value) => {
        const student_id = String(value);
        return {
          student_id,
          obtained_marks: formData.get(`obtained_${student_id}`),
          remarks: String(formData.get(`remarks_${student_id}`) ?? ""),
        };
      }),
    })
  );
}
