"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { deletePaper, savePaperAsTest, updatePaper } from "@/actions/papers";
import { PaperSheet } from "@/app/teacher/papers/[id]/paper-sheet";
import { PrintButton, type School } from "@/components/reports/print-sheet";
import { cardClassName, fieldClassName, labelClassName } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import {
  MAX_QUESTIONS,
  optionLetter,
  QUESTION_TYPES,
  totalMarks,
  TYPE_LABELS,
  type Question,
  type QuestionType,
} from "@/lib/papers/questions";
import type { ActionState } from "@/lib/utils/action-state";

type Paper = {
  id: string;
  title: string;
  questions: Question[];
  testId: string | null;
  place: string;
  materialUrl: string | null;
};

const VIEWS = [
  { id: "edit", label: "Edit" },
  { id: "paper", label: "Paper" },
  { id: "key", label: "Answer key" },
] as const;

const primary =
  "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60";
const secondary =
  "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900";
const iconButton =
  "rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-900";

const empty = (type: QuestionType): Question => ({
  type,
  text: "",
  options: type === "mcq" ? ["", "", "", ""] : [],
  correct: type === "mcq" ? 0 : null,
  answer: "",
  marks: 1,
});

// A key per question keeps the cursor in place when questions move.
let nextKey = 0;
const withKey = (question: Question) => ({ key: nextKey++, question });

export function PaperEditor({ paper, school }: { paper: Paper; school: School }) {
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("edit");
  const [title, setTitle] = useState(paper.title);
  const [items, setItems] = useState(() => paper.questions.map(withKey));
  const [changed, setChanged] = useState(false);
  const [testDate, setTestDate] = useState("");
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const questions = items.map((item) => item.question);
  const total = totalMarks(questions);

  function edit(next: typeof items) {
    setItems(next);
    setChanged(true);
    setState(null);
  }
  const change = (index: number, part: Partial<Question>) =>
    edit(
      items.map((item, i) =>
        i === index ? { ...item, question: { ...item.question, ...part } } : item
      )
    );
  function move(index: number, by: number) {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    edit(next);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex rounded-lg border border-zinc-300 p-0.5 dark:border-zinc-700">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className="rounded-md px-3 py-1.5 text-sm font-medium aria-pressed:bg-emerald-600 aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm font-medium">
          {questions.length} questions · {total} marks
        </p>
      </div>

      <div className="print:hidden">
        <FormAlert error={state?.error} success={state?.success} />
      </div>

      {view !== "edit" ? (
        <>
          <PrintButton
            className={primary}
            fileName={`${title}${view === "key" ? " - answer key" : ""}`}
          />
          <PaperSheet
            school={school}
            title={title}
            place={paper.place}
            questions={questions}
            isKey={view === "key"}
          />
        </>
      ) : (
        <div className="space-y-4 print:hidden">
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            AI can make mistakes. Please check every question and answer before you
            use this paper.
          </p>

          <div className={cardClassName}>
            <label htmlFor="title" className={labelClassName}>
              Title
            </label>
            <input
              id="title"
              value={title}
              maxLength={200}
              onChange={(event) => {
                setTitle(event.target.value);
                setChanged(true);
                setState(null);
              }}
              className={fieldClassName}
            />
            <p className="mt-2 text-sm text-zinc-500">
              {paper.place}
              {paper.materialUrl ? (
                <>
                  {" · "}
                  <a
                    href={paper.materialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    Open the study material
                  </a>
                </>
              ) : null}
            </p>
          </div>

          <ol className="space-y-4">
            {items.map(({ key, question }, index) => (
              <li key={key} className={`${cardClassName} space-y-3`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {index + 1}. {TYPE_LABELS[question.type].replace(/s$/, "")}
                  </p>
                  <div className="flex">
                    <button type="button" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} className={iconButton}>
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Move question ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)} className={iconButton}>
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Remove question ${index + 1}`} onClick={() => edit(items.filter((_, i) => i !== index))} className={iconButton}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <textarea
                  aria-label={`Text of question ${index + 1}`}
                  rows={2}
                  value={question.text}
                  onChange={(event) => change(index, { text: event.target.value })}
                  className={`${fieldClassName} field-sizing-content`}
                />
                {question.type === "mcq" ? (
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-xs text-zinc-500">
                      Options. Mark the right one.
                    </legend>
                    {question.options.map((option, n) => (
                      <div key={n} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={`correct-${key}`}
                          aria-label={`Option ${optionLetter(n)} is right`}
                          checked={question.correct === n}
                          onChange={() => change(index, { correct: n })}
                          className="accent-emerald-600"
                        />
                        {optionLetter(n)}
                        <input
                          aria-label={`Option ${optionLetter(n)}`}
                          value={option}
                          onChange={(event) =>
                            change(index, {
                              options: question.options.map((old, i) =>
                                i === n ? event.target.value : old
                              ),
                            })
                          }
                          className={fieldClassName}
                        />
                      </div>
                    ))}
                  </fieldset>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
                  <label className="text-xs text-zinc-500">
                    {question.type === "mcq" ? "Why it is right" : "Answer"}
                    <textarea
                      rows={2}
                      value={question.answer}
                      onChange={(event) => change(index, { answer: event.target.value })}
                      className={`${fieldClassName} field-sizing-content text-foreground`}
                    />
                  </label>
                  <label className="text-xs text-zinc-500">
                    Marks
                    <input
                      type="number"
                      min={0.5}
                      max={100}
                      step={0.5}
                      value={question.marks || ""}
                      onChange={(event) => change(index, { marks: Number(event.target.value) })}
                      className={`${fieldClassName} text-foreground`}
                    />
                  </label>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap gap-2">
            {QUESTION_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                disabled={items.length >= MAX_QUESTIONS}
                onClick={() => edit([...items, withKey(empty(type))])}
                className={`${secondary} inline-flex items-center gap-1.5`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {TYPE_LABELS[type].replace(/s$/, "")}
              </button>
            ))}
          </div>

          <div className={`${cardClassName} flex flex-wrap items-end gap-3`}>
            <button
              type="button"
              disabled={pending || !changed}
              onClick={() =>
                startTransition(async () => {
                  const result = await updatePaper({ paper_id: paper.id, title, questions });
                  setState(result);
                  if (result?.success) setChanged(false);
                })
              }
              className={primary}
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
            {paper.testId ? (
              <Link href={`/teacher/tests/${paper.testId}`} className={secondary}>
                Saved as a test: enter marks
              </Link>
            ) : (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-zinc-500">
                  Test date (optional)
                  <input
                    type="date"
                    value={testDate}
                    onChange={(event) => setTestDate(event.target.value)}
                    className={`${fieldClassName} text-foreground`}
                  />
                </label>
                <button
                  type="button"
                  disabled={pending || changed}
                  title={changed ? "Save your changes first" : undefined}
                  onClick={() =>
                    startTransition(async () =>
                      setState(await savePaperAsTest(paper.id, testDate))
                    )
                  }
                  className={secondary}
                >
                  Save as a test
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!confirm("Delete this paper? This cannot be undone.")) return;
                startTransition(async () => setState(await deletePaper(paper.id)));
              }}
              className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 sm:ml-auto dark:text-red-400 dark:hover:bg-red-950/40"
            >
              Delete paper
            </button>
          </div>
        </div>
      )}
    </>
  );
}
