"use server";

import { adminActor, teacherActor } from "@/lib/dal/auth";
import * as attendance from "@/lib/services/attendance";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

/** Reads one row per person: `status_{id}` and `remarks_{id}`. */
function readEntries(formData: FormData, key: "teacher_id" | "student_id") {
  return formData.getAll(key).map((value) => {
    const id = String(value);
    return {
      [key]: id,
      status: String(formData.get(`status_${id}`) ?? "present"),
      remarks: String(formData.get(`remarks_${id}`) ?? ""),
    };
  });
}

export async function saveTeacherAttendance(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await attendance.saveTeacherAttendance(await adminActor(), {
      date: String(formData.get("date") ?? ""),
      entries: readEntries(formData, "teacher_id"),
    })
  );
}

export async function saveStudentAttendance(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await attendance.saveStudentAttendance(await teacherActor(), {
      date: String(formData.get("date") ?? ""),
      section_id: String(formData.get("section_id") ?? ""),
      entries: readEntries(formData, "student_id"),
    })
  );
}
