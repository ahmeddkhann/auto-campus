import "server-only";

import { randomUUID } from "node:crypto";

import { DOCUMENTS_MAX_PIECES, OWN_MAX_PIECES } from "@/lib/documents/limits";
import { DocumentProblem } from "@/lib/documents/problem";
import { readPdf } from "@/lib/documents/read-pdf";
import { splitText } from "@/lib/documents/split";
import { downloadDocument, removeDocumentFile } from "@/lib/storage/school-documents";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/types/database";

type Document = Tables<"school_documents">;

const BATCH = 8;
const MAX_TRIES = 5;
/** How long to wait after the first, second, third and fourth failure. */
const WAIT_SECONDS = [15, 60, 5 * 60, 15 * 60];
/** An upload address works for two hours. After that the file never comes. */
const UPLOAD_HOURS = 3;

const isCode = (error: unknown, code: string) =>
  Boolean(error && typeof error === "object" && "message" in error && error.message === code);

/** Reads the text and saves it in pieces. Known pieces get their old vector. */
async function saveText(document: Document, run: string) {
  const { lines, note } = await readPdf(await downloadDocument(document.id));
  const { error } = await createSupabaseAdmin().rpc("save_document_pieces", {
    p_document: document.id,
    p_run: run,
    p_pieces: splitText(lines),
    p_note: note as string, // The generated types do not know it may be null.
  });
  if (isCode(error, "too_many_pieces")) {
    if (document.audience === "teacher") {
      throw new DocumentProblem(
        `There is no room for this much text. Your documents together can have ${OWN_MAX_PIECES} pieces, about 200 pages. Please remove one you no longer need, or upload one chapter at a time.`
      );
    }
    throw new DocumentProblem(
      `There is no room for this much text. All documents together can have ${DOCUMENTS_MAX_PIECES.toLocaleString("en")} pieces. Please remove a document first, or upload a shorter one.`
    );
  }
  if (error) throw error;
}

/** Makes the next few vectors. Returns false when there are none left. */
async function saveVectors(documentId: string, run: string) {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from("document_pieces")
    .select("id, content")
    .eq("document_id", documentId)
    .is("embedding", null)
    .order("position")
    .limit(BATCH);
  if (error) throw error;
  if (data.length === 0) return false;

  const { embedPassage } = await import("@/lib/documents/embed");
  const vectors: { id: number; embedding: string }[] = [];
  for (const { id, content } of data) {
    vectors.push({ id, embedding: JSON.stringify(await embedPassage(content)) });
  }
  const saved = await supabase.rpc("save_piece_vectors", {
    p_document: documentId,
    p_run: run,
    p_vectors: vectors,
  });
  if (saved.error) throw saved.error;
  return true;
}

async function work(document: Document, run: string, until: number) {
  const supabase = createSupabaseAdmin();
  /** Changes the row only while this run still has it. */
  const update = async (values: Partial<Document>) => {
    const { error } = await supabase
      .from("school_documents")
      .update({ run_id: null, locked_until: null, ...values })
      .eq("id", document.id)
      .eq("run_id", run);
    if (error) console.error("Saving a document's status failed:", error.message);
  };

  // Tries since the last progress. The database starts again at 0 as well.
  let tries = document.attempts;
  try {
    // Only when earlier runs stopped without a word, such as out of memory.
    if (tries > MAX_TRIES) throw new Error("Every earlier run stopped half way");
    if (document.pieces_total === 0) {
      await saveText(document, run);
      tries = 1;
    }
    while (await saveVectors(document.id, run)) {
      tries = 1;
      if (Date.now() >= until) return await update({ status: "waiting" });
    }
    const { error } = await supabase.rpc("finish_school_document", {
      p_document: document.id,
      p_run: run,
    });
    if (error) throw error;
  } catch (error) {
    // Removed meanwhile, or taken over by another run.
    if (isCode(error, "not_yours")) return;
    if (error instanceof DocumentProblem) {
      return await update({ status: "failed", error: error.message });
    }
    console.error(`Document ${document.id}, try ${tries} failed:`, error);
    if (tries >= MAX_TRIES) {
      return await update({
        status: "failed",
        error: `This did not work after ${MAX_TRIES} tries. Please press “Try again”. What was finished is kept.`,
      });
    }
    const wait = WAIT_SECONDS[tries - 1] * 1000;
    await update({
      status: "waiting",
      attempts: tries,
      next_try_at: new Date(Date.now() + wait).toISOString(),
    });
  }
}

/**
 * Works on waiting documents until the time is up. Whatever is finished is
 * saved, so the next call goes on from there. Returns whether there was work.
 */
export async function processDocuments(milliseconds: number) {
  const until = Date.now() + milliseconds;
  let worked = false;
  do {
    const run = randomUUID();
    const { data, error } = await createSupabaseAdmin().rpc("claim_school_document", { p_run: run });
    if (error) throw error;
    if (data.length === 0) break;
    worked = true;
    await work(data[0], run, until);
  } while (Date.now() < until);
  if (worked) await cleanUpDocuments(); // A new version leaves the old one behind.
  return worked;
}

/**
 * Deletes what was removed, uploads that never arrived, and the documents of
 * teachers who are no longer in the app. The row goes last:
 * while the file cannot be deleted, the next clean-up tries again.
 */
export async function cleanUpDocuments() {
  const supabase = createSupabaseAdmin();
  const old = new Date(Date.now() - UPLOAD_HOURS * 60 * 60 * 1000).toISOString();
  const [removed, lost, left] = await Promise.all([
    supabase.from("school_documents").select("id").not("deleted_at", "is", null),
    supabase.from("school_documents").select("id").eq("status", "uploading").lt("created_at", old),
    supabase.from("school_documents").select("id").eq("audience", "teacher").is("created_by", null),
  ]);
  const found = [removed, lost, left].flatMap(({ data }) => data ?? []);
  for (const id of new Set(found.map((row) => row.id))) {
    if (!(await removeDocumentFile(id))) continue;
    const { error } = await supabase.from("school_documents").delete().eq("id", id);
    if (error) console.error("Deleting a document failed:", error.message);
  }
  const error = removed.error ?? lost.error ?? left.error;
  if (error) console.error("Finding removed documents failed:", error.message);
}
