import "server-only";

import { z } from "zod";

import { getAiSettings } from "@/lib/dal/ai";
import { DOCUMENT_MAX_BYTES } from "@/lib/documents/limits";
import { cleanUpDocuments } from "@/lib/documents/process";
import { audiencesFor, searchDocuments } from "@/lib/documents/search";
import { fingerprint } from "@/lib/documents/split";
import {
  done,
  fail,
  invalid,
  requireRole,
  type Actor,
} from "@/lib/services/core";
import { createDocumentUpload, downloadDocument } from "@/lib/storage/school-documents";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { plainError } from "@/lib/utils/plain-messages";
import {
  changeDocumentSchema,
  documentQuestionSchema,
  newDocumentSchema,
  replaceDocumentSchema,
} from "@/validations/documents";

// None of these is offered to the AI: only a person decides what it may tell.

const PAGE = ["/admin/ai/documents"];
const NOT_FOUND = "This document is no longer there. Please open the page again.";

/** Checked, because the id also becomes part of a filter. */
const documentId = ({ id }: { id: unknown }) => z.uuid().safeParse(id).data ?? null;

const table = () => createSupabaseAdmin().from("school_documents");

async function reserve(
  actor: Actor,
  values: { title: string; audience: string; fileName: string; size: number; replaces?: string }
) {
  const { data: id, error } = await createSupabaseAdmin().rpc("reserve_school_document", {
    p_title: values.title,
    p_audience: values.audience,
    p_file_name: values.fileName,
    p_size: values.size,
    p_created_by: actor.userId,
    ...(values.replaces && { p_replaces: values.replaces }),
  });
  if (error?.message === "no_space") {
    return fail(
      "There is not enough room. All documents together can be 200 MB. Please remove one you no longer need."
    );
  }
  if (error?.message === "already_replacing") {
    return fail("A new version of this document is already on its way. Please wait until it is ready, or remove it.");
  }
  if (error) return fail(plainError(error));

  const upload = await createDocumentUpload(id);
  if (!upload) {
    await table().delete().eq("id", id);
    return fail("The upload could not start. Please try again.");
  }
  return done("", [], { id, upload });
}

/** Reserves the space and returns where the browser sends the file. */
export async function startDocument(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = newDocumentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid document.");
  return reserve(actor, parsed.data);
}

/** The same for a new version. The old one answers until it is ready. */
export async function startNewVersion(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = replaceDocumentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid document.");
  const { id, ...file } = parsed.data;
  const { data: old, error } = await table()
    .select("id, title, audience")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return fail(plainError(error));
  if (!old) return fail(NOT_FOUND);
  return reserve(actor, { ...file, title: old.title, audience: old.audience, replaces: id });
}

/** Checks the file that arrived. From then on it waits to be read. */
export async function finishUpload(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = documentId(input);
  if (!id) return fail(NOT_FOUND);
  const { data: document, error } = await table()
    .select("id, size_bytes")
    .eq("id", id)
    .eq("status", "uploading")
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return fail(plainError(error));
  if (!document) return fail(NOT_FOUND);

  /** The space is free again at once. */
  const refuse = async (message: string) => {
    await table().update({ deleted_at: new Date().toISOString() }).eq("id", id);
    await cleanUpDocuments();
    return fail(message, PAGE);
  };

  let file: Uint8Array;
  try {
    file = await downloadDocument(id);
  } catch (problem) {
    console.error("Reading an uploaded document failed:", problem);
    return refuse("The file did not arrive. Please try again.");
  }
  if (file.length > Math.min(document.size_bytes, DOCUMENT_MAX_BYTES)) {
    return refuse("The file is bigger than it said. Please choose it again.");
  }
  if (new TextDecoder("latin1").decode(file.subarray(0, 4)) !== "%PDF") {
    return refuse("This is not a PDF file. Please save the document as a PDF first.");
  }
  const file_hash = fingerprint(file);
  const { data: same, error: sameError } = await table()
    .select("title")
    .eq("file_hash", file_hash)
    .is("deleted_at", null)
    .neq("id", id)
    .limit(1);
  if (sameError) return fail(plainError(sameError));
  if (same.length > 0) {
    return refuse(`This file is already here, as “${same[0].title}”.`);
  }

  const { error: saveError } = await table()
    .update({ status: "waiting", file_hash })
    .eq("id", id);
  if (saveError) return fail(plainError(saveError));
  return done("The file has arrived. It is being read now.", PAGE);
}

/** Changes the title and who may get answers from it. Nothing is read again. */
export async function changeDocument(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = changeDocumentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid document.");
  const { id, title, audience } = parsed.data;
  // Also a new version on its way, or it would bring the old choice back.
  const { data, error } = await table()
    .update({ title, audience })
    .or(`id.eq.${id},replaces.eq.${id}`)
    .is("deleted_at", null)
    .select("id");
  if (error) return fail(plainError(error));
  if (data.length === 0) return fail(NOT_FOUND);
  return done(
    audience === "public"
      ? "Saved. Anyone can now get answers from this document."
      : "Saved. Only admins can now get answers from this document.",
    PAGE
  );
}

/** Starts a failed document again, from where it stopped. */
export async function retryDocument(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = documentId(input);
  if (!id) return fail(NOT_FOUND);
  const { data, error } = await table()
    .update({ status: "waiting", error: null, attempts: 0, next_try_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "failed")
    .is("deleted_at", null)
    .select("id");
  if (error) return fail(plainError(error));
  return data.length > 0 ? done("Trying again now.", PAGE) : fail(NOT_FOUND);
}

/** The AI stops using it at once. The file is deleted right after. */
export async function removeDocument(actor: Actor, input: { id: unknown }) {
  requireRole(actor, "admin");
  const id = documentId(input);
  if (!id) return fail(NOT_FOUND);
  const { data, error } = await table()
    .update({ deleted_at: new Date().toISOString() })
    .or(`id.eq.${id},replaces.eq.${id}`)
    .is("deleted_at", null)
    .select("id");
  if (error) return fail(plainError(error));
  if (data.length === 0) return fail(NOT_FOUND);
  await cleanUpDocuments();
  return done("The document is removed.", PAGE);
}

/** The switch “Answer from school documents”. */
export async function switchDocuments(actor: Actor, input: { on: boolean }) {
  requireRole(actor, "admin");
  const { id } = await getAiSettings();
  const values = { documents_enabled: input.on, updated_at: new Date().toISOString() };
  const settings = createSupabaseAdmin().from("ai_settings");
  const { error } = id
    ? await settings.update(values).eq("id", id)
    : await settings.insert(values);
  if (error) return fail(plainError(error));
  return done(
    input.on ? "The AI now answers from these documents." : "The AI no longer uses these documents.",
    PAGE
  );
}

/** Shows what the AI would be given for a question, as a parent or an admin. */
export async function tryQuestion(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = documentQuestionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid question.");
  const { question, audience } = parsed.data;
  try {
    return done("", [], await searchDocuments([question], audiencesFor(audience)));
  } catch (error) {
    console.error("Trying a question failed:", error);
    return fail("The documents could not be searched. Please try again.");
  }
}
