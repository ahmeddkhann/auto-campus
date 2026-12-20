"use server";

import { teacherActor } from "@/lib/dal/auth";
import { QUESTION_TYPES, type Question } from "@/lib/papers/questions";
import * as papers from "@/lib/services/papers";
import type { ActionState } from "@/lib/utils/action-state";
import { finishForm, goTo } from "@/lib/utils/form-action";

export async function generatePaper(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const path = formData.get("file_path");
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
    typeof path === "string" && path ? path : null
  );
  const state = finishForm(result);
  if (!result.ok) return state;
  return goTo(`/teacher/papers/${result.data.id}`, result.message);
}

/** Asks where to send the study material. The browser sends it there itself. */
export async function startMaterial(type: string, size: number) {
  const result = await papers.startMaterial(await teacherActor(), { type, size });
  return result.ok ? { upload: result.data } : { error: result.error };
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
  if (!state?.success) return state;
  return goTo("/teacher/papers", state.success);
}
