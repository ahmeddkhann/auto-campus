"use server";

import { redirect } from "next/navigation";

import { teacherActor } from "@/lib/dal/auth";
import { QUESTION_TYPES, type Question } from "@/lib/papers/questions";
import * as papers from "@/lib/services/papers";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm } from "@/lib/utils/form-action";

export async function generatePaper(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const file = formData.get("file");
  const result = await papers.generatePaper(
    await teacherActor(),
    {
      section_id: formData.get("section_id"),
      subject_id: formData.get("subject_id"),
      source: formData.get("source"),
      topic: formData.get("topic") ?? "",
      difficulty: formData.get("difficulty"),
      mix: Object.fromEntries(
        QUESTION_TYPES.map((type) => [
          type,
          {
            count: Number(formData.get(`${type}_count`)),
            marks: Number(formData.get(`${type}_marks`)),
          },
        ])
      ),
    },
    file instanceof File ? file : null
  );
  const state = finishForm(result);
  if (!result.ok) return state;
  redirect(`/teacher/papers/${result.data.id}`);
}

export async function findWeakTopics(sectionId: string, subjectId: string) {
  const result = await papers.findWeakTopics(await teacherActor(), {
    section_id: sectionId,
    subject_id: subjectId,
  });
  return result.ok ? result.data : { error: result.error };
}

export async function updatePaper(input: {
  paper_id: string;
  title: string;
  questions: Question[];
}): Promise<ActionState> {
  return finishForm(await papers.updatePaper(await teacherActor(), input));
}

export async function savePaperAsTest(
  paperId: string,
  testDate: string
): Promise<ActionState> {
  return finishForm(
    await papers.savePaperAsTest(await teacherActor(), {
      paper_id: paperId,
      test_date: testDate,
    })
  );
}

export async function deletePaper(paperId: string): Promise<ActionState> {
  const state = finishForm(
    await papers.deletePaper(await teacherActor(), { paper_id: paperId })
  );
  if (state?.error) return state;
  redirect("/teacher/papers");
}
