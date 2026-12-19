"use server";

import { adminActor } from "@/lib/dal/auth";
import * as sections from "@/lib/services/sections";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

function readSubjectIds(formData: FormData) {
  return formData.getAll("subject_ids").map(String).filter(Boolean);
}

export async function updateSectionSubjects(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.updateSectionSubjects(await adminActor(), {
      section_id: formData.get("section_id"),
      subject_ids: readSubjectIds(formData),
    })
  );
}

export async function assignTeacherToSection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.assignTeacherToSection(await adminActor(), {
      section_id: formData.get("section_id"),
      teacher_id: formData.get("teacher_id"),
      subject_ids: readSubjectIds(formData),
    })
  );
}

export async function removeTeacherFromSection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.removeTeacherFromSection(await adminActor(), {
      section_id: formData.get("section_id"),
      teacher_id: formData.get("teacher_id"),
    })
  );
}

export async function appointPermanentHeadTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.appointPermanentHeadTeacher(await adminActor(), {
      section_id: formData.get("section_id"),
      teacher_id: formData.get("teacher_id"),
    })
  );
}

export async function appointTemporaryHeadTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.appointTemporaryHeadTeacher(await adminActor(), {
      section_id: formData.get("section_id"),
      teacher_id: formData.get("teacher_id"),
      duration: formData.get("duration"),
    })
  );
}

export async function removeHeadTeacher(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  return finishForm(
    await sections.removeHeadTeacher(await adminActor(), {
      id: formData.get("id"),
    })
  );
}
