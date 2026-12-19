/** One bit of text on a PDF page, with its place in points. */
export type TextItem = {
  str: string;
  dir: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
};

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/g;
const LTR = /[a-z]/gi;
const count = (text: string, letters: RegExp) => text.match(letters)?.length ?? 0;
const left = (item: TextItem) => item.transform[4];
const isRtl = (item: TextItem) => count(item.str, RTL) > 0;

/**
 * Urdu runs from right to left, but numbers and English words inside it from
 * left to right. A PDF stores only where each bit stands. Read in stored order,
 * the numbers of a line change places: "by the 10th, fine 50" becomes "by the
 * 50th, fine 10". So the line is put together again from its places.
 */
function rtlLine(items: TextItem[]) {
  const sorted = [...items].sort((a, b) => left(b) + b.width - (left(a) + a.width));
  const parts: string[] = [];
  let run: TextItem[] = [];
  const endRun = () => {
    parts.push(run.reverse().map(({ str }) => str).join(""));
    run = [];
  };
  for (const item of sorted) {
    const last = run.at(-1);
    if (isRtl(item)) {
      endRun();
      parts.push(item.str);
      continue;
    }
    // An empty gap is the border of a table cell, not a space between words.
    const isNewCell =
      last &&
      (left(last) - (left(item) + item.width) > 1.5 ||
        (!item.str.trim() && item.width > 0.8 * (last.height || 12)));
    if (isNewCell) {
      endRun();
      parts.push(" ");
    }
    run.push(item);
  }
  endRun();
  return parts.join("");
}

function lineText(items: TextItem[]) {
  const text = items.map(({ str }) => str).join("");
  return count(text, RTL) > count(text, LTR) ? rtlLine(items) : text;
}

/** Puts the bits of one page together into lines. */
export function linesOf(items: TextItem[]) {
  const lines: TextItem[][] = [];
  let line: TextItem[] = [];
  for (const item of items) {
    if (item.str) line.push(item);
    if (item.hasEOL && line.length > 0) {
      lines.push(line);
      line = [];
    }
  }
  if (line.length > 0) lines.push(line);

  // The cells of one table row can arrive as separate lines at one height.
  const rows: TextItem[][] = [];
  for (const next of lines) {
    const row = rows.at(-1);
    const sameHeight = row && Math.abs(row[0].transform[5] - next[0].transform[5]) < 1;
    if (sameHeight) row.push({ ...next[0], str: " ", width: 0 }, ...next);
    else rows.push(next);
  }

  return rows
    .map((row) =>
      lineText(row)
        // Letters that were drawn in a joined shape become normal letters.
        .replace(/[\ufb00-\ufb06\ufb50-\ufdff\ufe70-\ufeff]+/g, (text) => text.normalize("NFKC"))
        // Bullets from symbol fonts and other signs without a meaning.
        .replace(/[\ue000-\uf8ff]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
}
