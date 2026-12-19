/**
 * Limits for school documents. The total and the number of pieces are also in
 * `supabase_migration/phase8_documents.sql`, which enforces them.
 */
const MB = 1024 * 1024;
export const DOCUMENT_MAX_BYTES = 20 * MB;
export const DOCUMENTS_TOTAL_BYTES = 200 * MB;
export const DOCUMENTS_MAX_PIECES = 5_000;

/** Who may get answers from a document. */
export const AUDIENCES = ["admin", "public"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const AUDIENCE_LABELS: Record<Audience, string> = {
  admin: "Admin only",
  public: "Public",
};

export const megabytes = (bytes: number) =>
  bytes > 0 && bytes < MB / 10 ? "under 0.1 MB" : `${Math.round((bytes / MB) * 10) / 10} MB`;
