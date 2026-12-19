/**
 * Turns technical errors into sentences anyone can understand. What the
 * database or a form check says is never shown as it is.
 *
 * No server imports: it only works with text.
 */

type Issue = {
  code?: string;
  path: PropertyKey[];
  message: string;
  format?: string;
  origin?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
  inclusive?: boolean;
};

const LABELS: Record<string, string> = {
  full_name: "name",
  date: "date",
  due_date: "due date",
  employee_id: "employee",
  scholarship_percent: "scholarship percentage",
  amount_paid: "amount paid",
  entries: "list",
};

/** "due_date" becomes "due date", "section_id" becomes "section". */
function labelOf(field: string) {
  return (
    LABELS[field] ??
    field
      .replace(/_ids?$/, "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replaceAll("_", " ")
      .toLowerCase()
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The built-in messages of zod. Our own messages are already plain. */
const BUILT_IN = /^(Invalid (input|option|string|UUID|email|number|date|ISO|URL|key)|Too (small|big)|Unrecognized key)/;

/** What to tell a person about the first thing a form check did not accept. */
export function plainIssue(issue: Issue): string {
  if (!BUILT_IN.test(issue.message)) return issue.message;

  const field = issue.path.findLast((part) => typeof part === "string");
  if (!field || field === "id") {
    return "Something is missing. Please refresh the page and try again.";
  }
  const label = labelOf(field);
  const isChoice = /_ids?$/.test(field) || issue.code === "invalid_value";
  const row = issue.path.find((part) => typeof part === "number");
  const say = (text: string) =>
    row === undefined ? text : `Row ${Number(row) + 1}: ${text}`;

  if (isChoice) return say(`Please choose the ${label}.`);
  if (issue.format === "email") {
    return say("Please enter a full email address, like name@example.com.");
  }
  const isText = issue.origin === "string";
  if (issue.code === "too_small") {
    const min = Number(issue.minimum);
    if (issue.origin === "array") return say(`Please fill in the ${label}.`);
    if (isText && min <= 1) return say(`Please fill in the ${label}.`);
    if (isText) return say(`${capital(label)} needs at least ${min} characters.`);
    return say(
      issue.inclusive === false
        ? `${capital(label)} must be more than ${min}.`
        : `${capital(label)} must be ${min} or more.`
    );
  }
  if (issue.code === "too_big") {
    const max = Number(issue.maximum);
    return say(
      isText
        ? `${capital(label)} can have at most ${max} characters.`
        : `${capital(label)} must be ${max} or less.`
    );
  }
  return say(`Please check the ${label}. It is empty or not filled in correctly.`);
}

type TechnicalError = { message: string; code?: string; status?: number };

/**
 * What to tell a person when the database or the login service refused. The
 * real reason goes to the server log.
 */
export function plainError(
  error: TechnicalError | null | undefined,
  fallback = "This could not be saved. Please try again in a moment."
): string {
  if (!error) return fallback;
  console.error("Request refused:", error.code ?? "", error.message);

  switch (error.code) {
    case "23505": // unique
      return "This already exists. Please check the list, or use a different name or number.";
    case "23503": // foreign key
      return "This cannot be done because other records are connected to it, such as students, marks or payments.";
    case "23502": // not null
      return "Some information is missing. Please fill in all the boxes and try again.";
    case "23514": // check
    case "22003": // number out of range
    case "22P02": // wrong kind of value
    case "22007": // wrong date
    case "22008":
      return "One of the values is not allowed. Please check the numbers and dates.";
    case "weak_password":
      return "This password is too easy to guess. Please choose a longer one with letters and numbers.";
    case "email_exists":
    case "user_already_exists":
      return "An account with this email already exists.";
    case "email_address_invalid":
      return "Please enter a full email address, like name@example.com.";
  }
  if (/fetch failed|network|timeout|timed out/i.test(error.message)) {
    return "There is no connection right now. Please try again in a moment.";
  }
  return fallback;
}
