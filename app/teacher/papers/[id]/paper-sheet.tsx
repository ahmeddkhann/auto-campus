import { PrintSheet, type School } from "@/components/reports/print-sheet";
import {
  optionLetter,
  QUESTION_TYPES,
  totalMarks,
  TYPE_LABELS,
  type Question,
} from "@/lib/papers/questions";

/** Room to write, in lines. Multiple choice is answered by circling. */
const LINES = { mcq: 0, short: 3, long: 10 };

/** The printed paper, or its answer key. */
export function PaperSheet({
  school,
  title,
  place,
  questions,
  isKey,
}: {
  school: School;
  title: string;
  place: string;
  questions: Question[];
  isKey: boolean;
}) {
  const parts = QUESTION_TYPES.map((type) => ({
    type,
    questions: questions.filter((question) => question.type === type),
  })).filter((part) => part.questions.length > 0);

  return (
    <PrintSheet
      school={school}
      title={isKey ? `${title}: answer key` : title}
      subtitle={`${place} · Total marks: ${totalMarks(questions)}`}
    >
      {isKey ? null : (
        <p className="flex flex-wrap gap-x-6 gap-y-3">
          {["Name", "Roll number", "Date"].map((label) => (
            <span key={label} className="flex min-w-40 flex-1 items-end gap-2">
              {label}:<span className="h-5 flex-1 border-b border-zinc-400" />
            </span>
          ))}
        </p>
      )}
      {parts.map(({ type, questions: list }, index) => {
        const before = parts
          .slice(0, index)
          .reduce((sum, part) => sum + part.questions.length, 0);
        return (
          <section key={type} className="space-y-4">
            <h3 className="break-after-avoid border-b border-zinc-300 pb-1 font-semibold">
              {TYPE_LABELS[type]} ({totalMarks(list)} marks)
            </h3>
            <ol className="space-y-5">
              {list.map((question, n) => (
                <li key={n} className="flex break-inside-avoid gap-3">
                  <span className="font-medium">{before + n + 1}.</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="flex justify-between gap-4">
                      <span className="break-words whitespace-pre-line">{question.text}</span>
                      <span className="shrink-0 text-zinc-600">[{question.marks}]</span>
                    </p>
                    {isKey ? (
                      <Answer question={question} />
                    ) : (
                      <>
                        {question.options.length > 0 ? (
                          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
                            {question.options.map((option, i) => (
                              <li key={i}>
                                {optionLetter(i)}. {option}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {Array.from({ length: LINES[type] }, (_, line) => (
                          <div key={line} className="h-6 border-b border-zinc-300" />
                        ))}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </PrintSheet>
  );
}

function Answer({ question }: { question: Question }) {
  return (
    <div className="space-y-1 text-zinc-700">
      {question.correct === null ? null : (
        <p className="font-semibold">
          {optionLetter(question.correct)}. {question.options[question.correct]}
        </p>
      )}
      <p className="break-words whitespace-pre-line">{question.answer}</p>
    </div>
  );
}
