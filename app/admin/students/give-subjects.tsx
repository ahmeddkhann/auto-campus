"use client";

import { createContext, useContext, useState } from "react";

import { changeSubjectsOfStudents } from "@/actions/students";
import {
  buttonPrimaryClassName,
  buttonSecondaryClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { useSavingForm } from "@/lib/utils/use-saving-form";

const FORM = "give-subjects";

const Ticked = createContext<{
  ticked: string[];
  tick: (id: string, on: boolean) => void;
}>({ ticked: [], tick: () => {} });

/** The box in front of a student. It belongs to the form above the table. */
export function StudentBox({ id, name }: { id: string; name: string }) {
  const { ticked, tick } = useContext(Ticked);
  return (
    <input
      type="checkbox"
      form={FORM}
      name="student_ids"
      value={id}
      checked={ticked.includes(id)}
      onChange={(event) => tick(id, event.target.checked)}
      aria-label={`Choose ${name}`}
      className="h-4 w-4"
    />
  );
}

/** Around the table of students: gives subjects to everyone who is ticked. */
export function GiveSubjects({
  ids,
  subjects,
  children,
}: {
  /** The students in the table. */
  ids: string[];
  subjects: Array<{ id: string; name: string; code: string | null }>;
  children: React.ReactNode;
}) {
  const [state, formProps, pending] = useSavingForm(changeSubjectsOfStudents);
  const [chosen, setChosen] = useState<string[]>([]);
  // After a search, students who are no longer in the table do not count.
  const ticked = chosen.filter((id) => ids.includes(id));
  const tick = (id: string, on: boolean) =>
    setChosen((old) => (on ? [...old, id] : old.filter((item) => item !== id)));

  return (
    <Ticked value={{ ticked, tick }}>
      <div className="space-y-4">
        <form
          id={FORM}
          {...formProps}
          onReset={() => setChosen([])}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={ids.length > 0 && ticked.length === ids.length}
                onChange={(event) => setChosen(event.target.checked ? ids : [])}
              />
              Choose all {ids.length}
            </label>
            <span className="text-zinc-500">
              {ticked.length ? `${ticked.length} chosen` : "Tick students to change their subjects."}
            </span>
          </div>
          <FormAlert error={state?.error} success={state?.success} />
          {ticked.length ? (
            <fieldset className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <legend className="px-1 text-sm font-medium">Subjects</legend>
              {subjects.length ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {subjects.map((subject) => (
                    <label
                      key={subject.id}
                      className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
                    >
                      <input type="checkbox" name="subject_ids" value={subject.id} />
                      {subject.name}
                      {subject.code ? ` (${subject.code})` : ""}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500">
                  There are no subjects yet. Please add them under Courses first.
                </p>
              )}
              <p className="text-sm text-zinc-500">
                Their other subjects stay as they are. Moving a student to another
                section gives them the subjects of that section instead.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  name="change"
                  value="give"
                  disabled={pending}
                  className={buttonPrimaryClassName}
                >
                  {pending ? "Saving..." : "Give subjects"}
                </button>
                <button
                  type="submit"
                  name="change"
                  value="take"
                  disabled={pending}
                  className={buttonSecondaryClassName}
                >
                  Take away
                </button>
              </div>
            </fieldset>
          ) : null}
        </form>
        {children}
      </div>
    </Ticked>
  );
}
