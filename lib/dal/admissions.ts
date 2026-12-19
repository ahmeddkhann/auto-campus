import "server-only";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { allRows } from "@/lib/supabase/all-rows";
import { Constants, type Enums } from "@/lib/types/database";

function isAdmissionStatus(v: string): v is Enums<"admission_status"> {
  return (Constants.public.Enums.admission_status as readonly string[]).includes(v);
}

export async function listAdmissions({
  status,
  classId,
}: {
  status?: string;
  classId?: string;
} = {}) {
  const admin = createSupabaseAdmin();
  let query = admin
    .from("admissions")
    .select("*, classes(id, name)")
    .order("submitted_at", { ascending: false });

  // Unknown values (e.g. a hand-edited URL) are ignored instead of erroring.
  if (status && isAdmissionStatus(status)) query = query.eq("status", status);
  if (classId) query = query.eq("class_id", classId);

  const sorted = query.order("id");
  return allRows((first, last) => sorted.range(first, last));
}

export async function getAdmission(id: string) {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("admissions")
    .select("*, classes(id, name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listClassesForAdmission() {
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("classes")
    .select("id, name, sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/** Signed (1 hour) download links for an admission's uploaded documents. */
export async function getAdmissionDocumentLinks(documents: unknown) {
  const docs = (Array.isArray(documents) ? documents : []).filter(
    (d): d is { path: string; name?: string; type?: string; size?: number } =>
      typeof d?.path === "string" && d.path.startsWith("admissions/")
  );
  if (docs.length === 0) return [];

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.storage
    .from("documents")
    .createSignedUrls(
      docs.map((d) => d.path),
      60 * 60
    );
  if (error) throw error;

  return docs.map((d, i) => ({
    name: d.name || d.path.split("/").pop() || "Document",
    type: d.type ?? "",
    size: d.size ?? 0,
    url: data?.[i]?.signedUrl ?? null,
  }));
}
