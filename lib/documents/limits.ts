/**
 * Limits for documents. The totals and the numbers of pieces are also in
 * `supabase_migration/phase9_teacher_chat.sql`, which enforces them.
 */
const MB = 1024 * 1024;
export const DOCUMENT_MAX_BYTES = 20 * MB;
export const DOCUMENTS_TOTAL_BYTES = 200 * MB;
export const DOCUMENTS_MAX_PIECES = 5_000;
/** For one teacher. All teachers together may use half of the whole room. */
export const OWN_TOTAL_BYTES = 20 * MB;
export const OWN_MAX_PIECES = 500;

/**
 * Who may get answers from a document of the school. A teacher's own document is
 * marked "teacher" instead, and only its owner gets answers from it.
 */
export const AUDIENCES = ["admin", "public"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const AUDIENCE_LABELS: Record<Audience, string> = {
  admin: "Admin only",
  public: "Public",
};

export const megabytes = (bytes: number) =>
  bytes > 0 && bytes < MB / 10 ? "under 0.1 MB" : `${Math.round((bytes / MB) * 10) / 10} MB`;
