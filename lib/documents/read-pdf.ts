import "server-only";

import { getDocumentProxy } from "unpdf";

import { linesOf, type TextItem } from "@/lib/documents/lines";
import { DocumentProblem } from "@/lib/documents/problem";

/** Fewer letters than this on a page is a page number, not text. */
const MIN_LETTERS = 20;
/** Above this share of lost letters, the rest cannot be trusted either. */
const MAX_LOST = 0.03;

const letters = (text: string) => text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;

/** Returns the lines of a PDF, and a note when some pages had no text. */
export async function readPdf(data: Uint8Array) {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(data, { verbosity: 0 });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      throw new DocumentProblem("This PDF is locked with a password. Please upload it without one.");
    }
    if (name === "InvalidPDFException") {
      throw new DocumentProblem("This PDF is damaged and cannot be opened. Please save it again as a PDF and upload that.");
    }
    throw error;
  }

  try {
    const lines: string[] = [];
    let empty = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      const found = linesOf(items.filter((item) => "str" in item) as TextItem[]);
      if (letters(found.join("")) < MIN_LETTERS) empty += 1;
      lines.push(...found);
      page.cleanup();
    }

    const text = lines.join("");
    const lost = text.match(/[\0\ufffd]/g)?.length ?? 0;
    if (lost > MAX_LOST * (letters(text) + lost) && lost > 5) {
      throw new DocumentProblem(
        "Many letters in this PDF cannot be read. This happens with Nastaliq fonts such as Jameel Noori. Please change the font to Arial or Times New Roman, save it as a PDF again and upload that."
      );
    }
    if (letters(text) < MIN_LETTERS) {
      throw new DocumentProblem(
        "This PDF has no text in it, only pictures. Scanned pages cannot be read yet. Please upload a PDF made from the original document, for example with “Save as PDF” in Word."
      );
    }
    return {
      lines: lines.map((line) => line.replace(/[\0\ufffd]/g, "")),
      note: empty
        ? `${empty} of ${pdf.numPages} pages have no text that can be read, so the AI does not know them.`
        : null,
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
