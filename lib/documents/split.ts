import "server-only";

import { createHash } from "node:crypto";

/** In characters. The longest still fits into the model, in Urdu too. */
const MIN = 300;
const USUAL = 800;
const MAX = 1_300;

export const fingerprint = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

export type Piece = { position: number; content: string; hash: string };

/** A short line without an end, such as "3. Refunds" or "Uniform:". */
function isHeading(line: string) {
  if (line.length > 70 || /[.,;،۔؛|]$/.test(line) || !/\p{L}/u.test(line)) return false;
  return (
    /[:：]$/.test(line) ||
    /^(\d+[.)]\s|chapter |section )/i.test(line) ||
    (/[A-Z]/.test(line) && line === line.toUpperCase() && line.length > 4)
  );
}

/** Cuts lines that are too long, between words when there are any. */
function shorten(line: string) {
  const parts: string[] = [];
  while (line.length > MAX) {
    const space = line.lastIndexOf(" ", MAX);
    const end = space > MAX / 2 ? space : MAX;
    parts.push(line.slice(0, end));
    line = line.slice(end).trim();
  }
  return [...parts, line];
}

/**
 * Splits a document into pieces the AI can be given one by one.
 *
 * Where a piece ends depends only on the text around that place. After a change
 * at the top, the pieces further down therefore stay exactly the same, and only
 * the changed ones need new vectors.
 */
export function splitText(lines: string[]): Piece[] {
  const texts: string[] = [];
  let piece: string[] = [];
  let size = 0;
  const end = () => {
    if (piece.length > 0) texts.push(piece.join("\n"));
    piece = [];
    size = 0;
  };

  for (const line of lines.flatMap(shorten)) {
    if (size + line.length > MAX || (size >= MIN && isHeading(line))) end();
    piece.push(line);
    size += line.length + 1;
    // About one line in three ends a piece that is long enough.
    if (size >= USUAL && parseInt(fingerprint(line).slice(0, 4), 16) % 3 === 0) end();
  }
  end();
  return texts.map((content, position) => ({ position, content, hash: fingerprint(content) }));
}
