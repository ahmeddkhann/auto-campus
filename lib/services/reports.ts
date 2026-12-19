import "server-only";

import { generateText, isStepCount, type StopCondition, type ToolSet } from "ai";

import { PROVIDERS } from "@/lib/ai/catalogue";
import { aiErrorMessage } from "@/lib/ai/errors";
import { Mask, unmask } from "@/lib/ai/mask";
import { openTools } from "@/lib/ai/mcp";
import { openAi } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { writeCommentary } from "@/lib/reports/commentary";
import { getFinancialReport } from "@/lib/reports/finance";
import { listFacts, LISTS, runList, type ListReport } from "@/lib/reports/lists";
import { periodName, type Period } from "@/lib/reports/period";
import { done, fail, requireRole, type Actor } from "@/lib/services/core";

/** The AI sees this many rows of a list. The person sees all of them. */
const ROWS_FOR_AI = 100;

async function explain(error: unknown) {
  const { provider } = await getAiSettings();
  return fail(aiErrorMessage(error, provider ? PROVIDERS[provider].label : undefined));
}

/** Writes the text under the financial report. It gets totals only. */
export async function summariseFinances(actor: Actor, input: Period) {
  requireRole(actor, "admin");
  const report = await getFinancialReport(input);
  if ("error" in report) return fail(report.error);
  try {
    const { model } = await openAi("reports", { userId: actor.userId });
    const text = await writeCommentary(
      model,
      `Write about the school's finances for ${periodName(input)}: the result, the biggest costs, how income and spending changed from month to month, and unpaid fees.`,
      { period: periodName(input), ...report }
    );
    return done("The summary is ready.", [], { text });
  } catch (error) {
    return explain(error);
  }
}

const LIST_RULES = `You turn a school administrator's request into one list.
- Pick the single report_ tool that fits and fill in only the filters that were asked for. Look up the ids of classes, sections and subjects first.
- "More than 3" of whole days means at least 4. "Below 50%" means below_percent 50.
- Work out dates such as "this month" from today's date. If the request depends on dates you were not given, such as a term or a school year, do not guess: ask for the first and last day.
- If no tool can produce what was asked, or a part of the request has no filter, do not call a report_ tool. Say in one or two plain sentences what is not possible and what is.
- Never list people or figures yourself.`;

const listNames = new Set(LISTS.map((list) => list.name));

/** Stops as soon as a list worked. A refused filter may be corrected. */
const listIsReady: StopCondition<ToolSet> = ({ steps }) =>
  Boolean(chosenList(steps.at(-1)));

function chosenList(step?: {
  toolResults: { toolName: string; input: unknown; output: unknown }[];
}) {
  return step?.toolResults.find(
    ({ toolName, output }) =>
      listNames.has(toolName) && !(output as { isError?: boolean }).isError
  );
}

/**
 * Makes the list an admin asks for in their own words. The AI only picks the
 * list and its filters; the app fills it from the database.
 */
export async function createList(
  actor: Actor,
  input: { request: unknown; from?: unknown; to?: unknown }
) {
  requireRole(actor, "admin");
  const request = typeof input.request === "string" ? input.request.trim() : "";
  if (!request) return fail("Please say which list you need.");
  if (request.length > 1000) return fail("Please keep the request shorter.");
  const today = new Date().toISOString().slice(0, 10);
  const dates =
    input.from || input.to
      ? `\nFirst day: ${input.from || "not given"}. Last day: ${input.to || "not given"}.`
      : "";

  let report: ListReport;
  let commentary: string | null = null;
  let problem: string | null = null;
  try {
    const { model } = await openAi("reports", { userId: actor.userId });
    const { tools, close } = await openTools(actor, {
      mask: new Mask(),
      only: ({ name }) =>
        listNames.has(name) || name === "list_classes" || name === "list_subjects",
    });
    const result = await generateText({
      model,
      instructions: LIST_RULES,
      prompt: `Today is ${today}.${dates}\n\nRequest: ${request}`,
      tools,
      stopWhen: [listIsReady, isStepCount(8)],
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(90_000),
    }).finally(close);

    const chosen = result.steps.map(chosenList).findLast(Boolean);
    if (!chosen) {
      return fail(
        result.text.trim() ||
          "I could not turn this into a list. Please say it in another way."
      );
    }
    report = await runList(chosen.toolName, chosen.input);

    if (report.rows.length > 0) {
      try {
        commentary = await describeList(model, request, report);
      } catch (error) {
        // The list itself is right, so it is shown without the text.
        problem = (await explain(error)).error;
      }
    }
  } catch (error) {
    return explain(error);
  }
  return done("The list is ready.", [], { ...report, commentary, problem });
}

async function describeList(
  model: Parameters<typeof writeCommentary>[0],
  request: string,
  report: ListReport
) {
  const mask = new Mask();
  const rows = report.rows.slice(0, ROWS_FOR_AI).map((row) =>
    Object.fromEntries(report.columns.map(({ key }) => [key, row[key]]))
  );
  const data = {
    list: report.title,
    filters: report.filters,
    facts_about_all_rows: listFacts(report),
    rows: mask.hide(rows),
  };
  const text = await writeCommentary(
    model,
    `The administrator asked for: ${request}\nWrite a short report on the list: a summary, the key numbers, what stands out, and suggestions.`,
    data,
    Object.keys(mask.names)
  );
  return unmask(text, mask.names);
}
