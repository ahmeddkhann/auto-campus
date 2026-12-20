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
  ownDocumentSchema,
  replaceDocumentSchema,
} from "@/validations/documents";

// None of these is offered to the AI: only a person decides what it may tell.

const PAGE = ["/admin/ai/documents"];
const pagesOf = (actor: Actor) => (actor.role === "admin" ? PAGE : ["/teacher/documents"]);
const NOT_FOUND = "This document is no longer there. Please open the page again.";

/** Checked, because the id also becomes part of a filter. */
const documentId = ({ id }: { id: unknown }) => z.uuid().safeParse(id).data ?? null;

const table = () => createSupabaseAdmin().from("school_documents");

/** An admin manages the documents of the school, a teacher only their own. */
const manages = (actor: Actor, row: { audience: string; created_by: string | null }) =>
  actor.role === "admin"
    ? row.audience !== "teacher"
    : row.audience === "teacher" && row.created_by === actor.userId;

/** The document, or null when it is gone or somebody else's. */
async function findManaged(actor: Actor, id: string) {
  const { data, error } = await table()
    .select("id, title, audience, created_by, status, size_bytes")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data && manages(actor, data) ? data : null;
}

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
    if (actor.role === "teacher") {
      return fail("The school has no more room for documents of teachers. Please ask an admin.");
    }
    return fail(
      "There is not enough room. All documents together can be 200 MB. Please remove one you no longer need."
    );
  }
  if (error?.message === "no_own_space") {
    return fail(
      "There is not enough room. Your documents together can be 20 MB. Please remove one you no longer need."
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
  if (actor.role === "teacher") {
    const own = ownDocumentSchema.safeParse(input);
    if (!own.success) return invalid(own.error, "Invalid document.");
    return reserve(actor, { ...own.data, audience: "teacher" });
  }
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
  const old = await findManaged(actor, id);
  if (!old) return fail(NOT_FOUND);
  return reserve(actor, { ...file, title: old.title, audience: old.audience, replaces: id });
}

/** Checks the file that arrived. From then on it waits to be read. */
export async function finishUpload(actor: Actor, input: { id: unknown }) {
  const id = documentId(input);
  const document = id && (await findManaged(actor, id));
  if (!document || document.status !== "uploading") return fail(NOT_FOUND);

  /** The space is free again at once. */
  const refuse = async (message: string) => {
    await table().update({ deleted_at: new Date().toISOString() }).eq("id", id);
    await cleanUpDocuments();
    return fail(message, pagesOf(actor));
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
    .select("title, audience, created_by")
    .eq("file_hash", file_hash)
    .is("deleted_at", null)
    .neq("id", id);
  if (sameError) return fail(plainError(sameError));
  // That somebody else has the same file is not for this person to know.
  const known = same.find((row) => manages(actor, row));
  if (known) return refuse(`This file is already here, as “${known.title}”.`);

  const { error: saveError } = await table()
    .update({ status: "waiting", file_hash })
    .eq("id", id);
  if (saveError) return fail(plainError(saveError));
  return done("The file has arrived. It is being read now.", pagesOf(actor));
}

/** Changes the title and who may get answers from it. Nothing is read again. */
export async function changeDocument(actor: Actor, input: unknown) {
  requireRole(actor, "admin");
  const parsed = changeDocumentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Invalid document.");
  const { id, title, audience } = parsed.data;
  if (!(await findManaged(actor, id))) return fail(NOT_FOUND);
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
  const id = documentId(input);
  if (!id || !(await findManaged(actor, id))) return fail(NOT_FOUND);
  const { data, error } = await table()
    .update({ status: "waiting", error: null, attempts: 0, next_try_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "failed")
    .is("deleted_at", null)
    .select("id");
  if (error) return fail(plainError(error));
  return data.length > 0 ? done("Trying again now.", pagesOf(actor)) : fail(NOT_FOUND);
}

/** The AI stops using it at once. The file is deleted right after. */
export async function removeDocument(actor: Actor, input: { id: unknown }) {
  const id = documentId(input);
  if (!id || !(await findManaged(actor, id))) return fail(NOT_FOUND);
  const { data, error } = await table()
    .update({ deleted_at: new Date().toISOString() })
    .or(`id.eq.${id},replaces.eq.${id}`)
    .is("deleted_at", null)
    .select("id");
  if (error) return fail(plainError(error));
  if (data.length === 0) return fail(NOT_FOUND);
  await cleanUpDocuments();
  return done("The document is removed.", pagesOf(actor));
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
