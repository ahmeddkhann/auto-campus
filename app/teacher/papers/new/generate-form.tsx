"use client";

import { startTransition, useActionState, useState, useTransition } from "react";

import { findWeakTopics, generatePaper, startMaterial } from "@/actions/papers";
import {
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import {
  DIFFICULTIES,
  marksOfMix,
  MATERIAL_MAX_BYTES,
  MATERIAL_TYPES,
  QUESTION_TYPES,
  TYPE_LABELS,
  type Mix,
} from "@/lib/papers/questions";
import { sendFile } from "@/lib/utils/send-file";

const SOURCES = [
  { value: "topic", label: "Whole class", help: "A test on a topic you choose." },
  {
    value: "weak_students",
    label: "Weak students",
    help: "Practice on the topics they struggle with.",
  },
  { value: "document", label: "From a file", help: "Made from your study material." },
] as const;

const START: Mix = {
  mcq: { count: 10, marks: 1 },
  short: { count: 5, marks: 2 },
  long: { count: 2, marks: 5 },
};

type Weak = Awaited<ReturnType<typeof findWeakTopics>>;

export function GenerateForm({
  subjects,
  fileTypes,
}: {
  subjects: { sectionId: string; subjectId: string; label: string }[];
  fileTypes: string[];
}) {
  const [state, action, writing] = useActionState(generatePaper, null);
  const [sending, setSending] = useState(false);
  const pending = sending || writing;
  const [source, setSource] = useState<(typeof SOURCES)[number]["value"]>("topic");
  const [chosen, setChosen] = useState(0);
  const [topic, setTopic] = useState("");
  const [mix, setMix] = useState(START);
  const [weak, setWeak] = useState<Weak | null>(null);
  const [looking, startLooking] = useTransition();
  const [fileError, setFileError] = useState<string>();
  const { sectionId, subjectId } = subjects[chosen];
  const typeNames = fileTypes
    .map((type) => MATERIAL_TYPES[type].extension.toUpperCase())
    .join(", ");

  return (
    <form
      className={`${cardClassName} space-y-5`}
      // Not `action`, which would empty the form when something goes wrong.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const file = data.get("file");
        data.delete("file"); // It goes straight to the storage instead.
        if (!(file instanceof File)) return startTransition(() => action(data));
        void (async () => {
          setFileError(undefined);
          setSending(true);
          try {
            const { upload, error } = await startMaterial(file.type, file.size);
            if (!upload) return setFileError(error);
            if (!(await sendFile(upload, file))) {
              return setFileError("The file could not be sent after 3 tries. Please check your connection and try again.");
            }
            data.set("file_path", upload.path);
            startTransition(() => action(data));
          } catch {
            setFileError("There is no connection. Please try again.");
          } finally {
            setSending(false);
          }
        })();
      }}
    >
      <FormAlert error={state?.error} />
      <input type="hidden" name="section_id" value={sectionId} />
      <input type="hidden" name="subject_id" value={subjectId} />

      <fieldset>
        <legend className={labelClassName}>Who or what is it for?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {SOURCES.map(({ value, label, help }) => (
            <label
              key={value}
              className="flex cursor-pointer gap-2 rounded-lg border border-zinc-300 p-3 text-sm has-checked:border-emerald-600 has-checked:bg-emerald-50 dark:border-zinc-700 dark:has-checked:bg-emerald-950/40"
            >
              <input
                type="radio"
                name="source"
                value={value}
                checked={source === value}
                onChange={() => setSource(value)}
                className="mt-0.5 accent-emerald-600"
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="text-zinc-500">{help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="subject" className={labelClassName}>
          Section and subject
        </label>
        <select
          id="subject"
          value={chosen}
          onChange={(event) => {
            setChosen(Number(event.target.value));
            setWeak(null);
          }}
          className={fieldClassName}
        >
          {subjects.map(({ label }, index) => (
            <option key={label + index} value={index}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {source === "weak_students" ? (
        <div className="space-y-3 rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <button
            type="button"
            disabled={looking}
            onClick={() =>
              startLooking(async () => {
                const result = await findWeakTopics(sectionId, subjectId);
                setWeak(result);
                if ("topics" in result && result.topics.length > 0) {
                  setTopic(
                    result.topics.map((row) => row.topic).join(", ").slice(0, 300)
                  );
                }
              })
            }
            className="rounded-lg border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {looking ? "Looking…" : "Find weak students and topics"}
          </button>
          {weak ? <WeakResult weak={weak} /> : null}
        </div>
      ) : null}

      {source === "document" ? (
        <div>
          <label htmlFor="file" className={labelClassName}>
            Study material
          </label>
          <input
            id="file"
            name="file"
            type="file"
            required
            accept={fileTypes.join(",")}
            aria-describedby="file-help"
            onChange={(event) => {
              const size = event.target.files?.[0]?.size ?? 0;
              const tooBig = size > MATERIAL_MAX_BYTES;
              setFileError(tooBig ? "The file must be 10 MB or smaller." : undefined);
              if (tooBig) event.target.value = "";
            }}
            className={fieldClassName}
          />
          <p id="file-help" className="mt-1 text-xs text-zinc-500">
            {typeNames}, up to 10 MB. The file is sent to the AI provider and kept
            in private storage.
          </p>
          <FormAlert error={fileError} />
        </div>
      ) : null}

      <div>
        <label htmlFor="topic" className={labelClassName}>
          {source === "document" ? "Topic (optional)" : "Topic"}
        </label>
        <input
          id="topic"
          name="topic"
          required={source !== "document"}
          maxLength={300}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder="Adding and subtracting fractions"
          className={fieldClassName}
        />
      </div>

      <div>
        <label htmlFor="difficulty" className={labelClassName}>
          Difficulty
        </label>
        <select
          id="difficulty"
          name="difficulty"
          defaultValue="medium"
          className={fieldClassName}
        >
          {DIFFICULTIES.map((value) => (
            <option key={value} value={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className={labelClassName}>Questions</legend>
        <div className="space-y-2">
          {QUESTION_TYPES.map((type) => (
            <div
              key={type}
              className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_7rem_7rem]"
            >
              <span className="col-span-2 text-sm sm:col-span-1 sm:pb-2">
                {TYPE_LABELS[type]}
              </span>
              {(["count", "marks"] as const).map((field) => (
                <label key={field} className="text-xs text-zinc-500">
                  {field === "count" ? "How many" : "Marks each"}
                  <input
                    type="number"
                    name={`${type}_${field}`}
                    aria-label={`${TYPE_LABELS[type]}: ${field === "count" ? "how many" : "marks each"}`}
                    required
                    min={field === "count" ? 0 : 0.5}
                    max={field === "count" ? 40 : 100}
                    step={field === "count" ? 1 : 0.5}
                    value={mix[type][field] || (field === "count" ? 0 : "")}
                    onChange={(event) =>
                      setMix({
                        ...mix,
                        [type]: { ...mix[type], [field]: Number(event.target.value) },
                      })
                    }
                    className={`${fieldClassName} text-foreground`}
                  />
                </label>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm font-medium" aria-live="polite">
          Total: {marksOfMix(mix)} marks
        </p>
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {sending ? "Sending the file…" : writing ? "Writing the paper…" : "Write the paper"}
      </button>
      {pending ? (
        <p role="status" className="text-sm text-zinc-500">
          This can take a few minutes. Please keep this page open.
        </p>
      ) : null}
    </form>
  );
}

function WeakResult({ weak }: { weak: Weak }) {
  if ("error" in weak) return <FormAlert error={weak.error} />;
  if (!weak.has_marks) {
    return <p>There are no marks for this subject yet. Please enter the topic yourself.</p>;
  }
  if (weak.students.length === 0) {
    return <p>No student is below 50% in this subject.</p>;
  }
  return (
    <div className="space-y-2" aria-live="polite">
      <p>
        <span className="font-medium">Below 50%:</span>{" "}
        {weak.students.map((row) => `${row.student} (${row.percent}%)`).join(", ")}
      </p>
      <p>
        <span className="font-medium">Weak topics:</span>{" "}
        {weak.topics.length > 0
          ? weak.topics.map((row) => `${row.topic} (${row.percent}%)`).join(", ")
          : "unknown, because their tests have no topic. Please enter the topic yourself."}
      </p>
      <p className="text-zinc-500">The AI gets only the topics, not the names.</p>
    </div>
  );
}
