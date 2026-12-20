import "server-only";

import {
  DOCUMENTS_MAX_PIECES,
  DOCUMENTS_TOTAL_BYTES,
  type Audience,
} from "@/lib/documents/limits";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const COLUMNS =
  "id, title, audience, status, file_name, size_bytes, pieces_total, pieces_done, note, error, replaces, created_at, ready_at, deleted_at";

const view = <T extends { audience: string; status: string }>(row: T) => ({
  ...row,
  audience: row.audience as Audience,
  pending: row.status === "waiting" || row.status === "reading",
});

/** The documents of the school, with a new version inside the one it will replace. */
export async function listDocuments() {
  const { data, error } = await createSupabaseAdmin()
    .from("school_documents")
    .select(COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw error;

  // Teachers' own documents only count for the space. Nobody else sees them.
  const shown = data.filter(
    (row) => !row.deleted_at && row.status !== "uploading" && row.audience !== "teacher"
  );
  const documents = shown
    .filter((row) => !row.replaces)
    .map((row) => {
      const next = shown.find((item) => item.replaces === row.id);
      return { ...view(row), next: next ? view(next) : null };
    });
  const sum = (key: "size_bytes" | "pieces_total") =>
    data.reduce((total, row) => total + row[key], 0);
  return {
    documents,
    isPending: shown.some((row) => view(row).pending),
    space: {
      bytes: sum("size_bytes"),
      maxBytes: DOCUMENTS_TOTAL_BYTES,
      pieces: sum("pieces_total"),
      maxPieces: DOCUMENTS_MAX_PIECES,
      teachers: data
        .filter((row) => row.audience === "teacher")
        .reduce((total, row) => total + row.size_bytes, 0),
    },
  };
}
export type DocumentRow = Awaited<ReturnType<typeof listDocuments>>["documents"][number];

const own = (profileId: string) =>
  createSupabaseAdmin()
    .from("school_documents")
    .select(COLUMNS)
    .eq("audience", "teacher")
    .eq("created_by", profileId)
    .is("deleted_at", null);

/** The documents of one teacher, newest first. Nobody else gets these. */
export async function listOwnDocuments(profileId: string) {
  const { data, error } = await own(profileId)
    .neq("status", "uploading")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map(view);
}

export async function getOwnDocument(profileId: string, id: string) {
  const { data, error } = await own(profileId).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/** The text of a document, as it was read from the file. */
export async function getDocumentText(id: string) {
  const { data, error } = await createSupabaseAdmin()
    .from("document_pieces")
    .select("content")
    .eq("document_id", id)
    .order("position");
  if (error) throw error;
  return data.map(({ content }) => content).join("\n");
}
