import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  ADMISSION_DOC_EXTENSIONS,
  type AdmissionDocument,
  type SentDocument,
} from "@/validations/admission";

/**
 * Private bucket. A file waits in `admissions/waiting/{visitor}/` until the
 * form is sent, and then moves to the folder of its application.
 */
const BUCKET = "documents";
const WAITING = "admissions/waiting";
const WAITING_HOURS = 24;
const MAX_PER_VISITOR = 30;
const LIST_SIZE = 1000;
const HOUR = 60 * 60 * 1000;

const bucket = () => createSupabaseAdmin().storage.from(BUCKET);

/**
 * One-time addresses for the browser to send the files to. The files do not
 * pass through our server, because Vercel refuses requests above 4.5 MB.
 */
export async function createAdmissionUploads(visitorHash: string, types: string[]) {
  return Promise.all(
    types.map(async (type) => {
      const path = `${WAITING}/${visitorHash}/${crypto.randomUUID()}.${ADMISSION_DOC_EXTENSIONS[type]}`;
      // Sending it again after a lost connection must not fail.
      const { data, error } = await bucket().createSignedUploadUrl(path, { upsert: true });
      if (error) throw error;
      return { bucket: BUCKET, path, token: data.token };
    })
  );
}

/** True when this visitor sent many files in the last hour without applying. */
export async function hasTooManyWaiting(visitorHash: string) {
  const { data, error } = await bucket().list(`${WAITING}/${visitorHash}`, {
    limit: MAX_PER_VISITOR,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error) throw error;
  const recent = data.filter((file) => Date.parse(file.created_at ?? "") > Date.now() - HOUR);
  return recent.length >= MAX_PER_VISITOR;
}

/**
 * Moves the files to the application and reads them there. After the move the
 * upload address cannot change them any more, so what is checked is what stays.
 */
export async function takeAdmissionFiles(admissionId: string, sent: SentDocument[]) {
  const taken: Array<{ document: AdmissionDocument; file: File }> = [];
  try {
    for (const [index, { path, name }] of sent.entries()) {
      const extension = path.split(".").at(-1) ?? "";
      const type = Object.keys(ADMISSION_DOC_EXTENSIONS).find(
        (key) => ADMISSION_DOC_EXTENSIONS[key] === extension
      );
      const target = `admissions/${admissionId}/${index + 1}.${extension}`;
      const { error: moveError } = await bucket().move(path, target);
      if (moveError) throw moveError;
      const document = { path: target, name, type: type ?? "", size: 0 };
      taken.push({ document, file: new File([], name) });

      const { data, error } = await bucket().download(target);
      if (error) throw error;
      taken[index] = {
        document: { ...document, size: data.size },
        file: new File([data], name, { type }),
      };
    }
    return taken;
  } catch (error) {
    console.error("Taking admission documents failed:", error);
    await removeAdmissionFiles(taken.map(({ document }) => document.path));
    return null;
  }
}

export async function removeAdmissionFiles(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await bucket().remove(paths);
  if (error) console.error("Admission document delete failed:", error.message);
}

/** Deletes files whose application was never sent. Part of the daily check. */
export async function cleanUpAdmissionFiles() {
  const { data: visitors, error } = await bucket().list(WAITING, { limit: LIST_SIZE });
  if (error) throw error;
  const old = Date.now() - WAITING_HOURS * HOUR;
  for (const visitor of visitors) {
    const folder = `${WAITING}/${visitor.name}`;
    const { data: files, error: listError } = await bucket().list(folder, { limit: LIST_SIZE });
    if (listError) throw listError;
    await removeAdmissionFiles(
      files
        .filter((file) => Date.parse(file.created_at ?? "") < old)
        .map((file) => `${folder}/${file.name}`)
    );
  }
}
