import "server-only";

import {
  DOCUMENTS_MAX_PIECES,
  DOCUMENTS_TOTAL_BYTES,
  type Audience,
} from "@/lib/documents/limits";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const COLUMNS =
  "id, title, audience, status, file_name, size_bytes, pieces_total, pieces_done, note, error, replaces, created_at, ready_at, deleted_at";

/** All documents, with a new version inside the one it will replace. */
export async function listDocuments() {
  const { data, error } = await createSupabaseAdmin()
    .from("school_documents")
    .select(COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const shown = data.filter((row) => !row.deleted_at && row.status !== "uploading");
  const view = (row: (typeof data)[number]) => ({
    ...row,
    audience: row.audience as Audience,
    pending: row.status === "waiting" || row.status === "reading",
  });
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
    },
  };
}
export type DocumentRow = Awaited<ReturnType<typeof listDocuments>>["documents"][number];
