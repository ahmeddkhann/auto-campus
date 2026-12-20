import "server-only";

import type { Audience } from "@/lib/documents/limits";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const RESULTS = 6;
const TRIES = 2;

/** An admin may use all documents of the school, all others only what is public. */
export const audiencesFor = (role: string): Audience[] =>
  role === "admin" ? ["admin", "public"] : ["public"];

export type FoundPiece = { id: number; title: string; date: string | null; text: string };

async function searchOnce(question: string, audiences: Audience[], owner?: string) {
  // Loaded only here: many pages know the tools, but few ever search.
  const { embedQuestion } = await import("@/lib/documents/embed");
  const { data, error } = await createSupabaseAdmin().rpc("search_school_documents", {
    p_question: JSON.stringify(await embedQuestion(question)),
    p_audiences: audiences,
    p_limit: RESULTS,
    ...(owner && { p_owner: owner }),
  });
  if (error) throw error;
  return data;
}

async function search(question: string, audiences: Audience[], owner?: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await searchOnce(question, audiences, owner);
    } catch (error) {
      if (attempt === TRIES) throw error;
      console.error("Document search failed, trying again:", error);
    }
  }
}

/**
 * The parts of the school's documents that fit the questions best. The caller
 * decides the audiences from who is asking, never from what they wrote. With an
 * `owner`, the documents of that one teacher are searched too.
 */
export async function searchDocuments(
  questions: string[],
  audiences: Audience[],
  owner?: string
): Promise<FoundPiece[]> {
  const best = new Map<number, Awaited<ReturnType<typeof searchOnce>>[number]>();
  for (const question of questions) {
    for (const row of await search(question, audiences, owner)) {
      const known = best.get(row.piece_id);
      if (!known || known.similarity < row.similarity) best.set(row.piece_id, row);
    }
  }
  return [...best.values()]
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, RESULTS)
    .map((row) => ({
      id: row.piece_id,
      title: row.title,
      date: row.ready_at?.slice(0, 10) ?? null,
      text: row.content,
    }));
}
