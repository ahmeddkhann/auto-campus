import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AddDocument } from "@/components/documents/add-document";
import { DocumentCard } from "@/components/documents/document-card";
import { KeepWorking } from "@/components/documents/keep-working";
import { Space } from "@/components/documents/space";
import { cardClassName } from "@/components/ui/field";
import { getAiSettings } from "@/lib/dal/ai";
import { getUser } from "@/lib/dal/auth";
import { listOwnDocuments } from "@/lib/dal/documents";
import { megabytes, OWN_MAX_PIECES, OWN_TOTAL_BYTES } from "@/lib/documents/limits";

export const instant = false;

export default async function MyDocumentsPage() {
  await connection(); // The status changes from one moment to the next.
  const profile = await getUser();
  if (!profile) redirect("/login?next=/teacher/documents");
  const [documents, settings] = await Promise.all([listOwnDocuments(profile.id), getAiSettings()]);
  const bytes = documents.reduce((sum, row) => sum + row.size_bytes, 0);
  const pieces = documents.reduce((sum, row) => sum + row.pieces_total, 0);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Upload your own teaching material. Ask AI can answer questions from it
        and write papers from it. Only you get answers from these documents.
      </p>
      {settings.enabled && settings.documents ? null : (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {settings.enabled
            ? "An admin has switched off answers from documents. You can still ask AI to write a paper from one."
            : "An admin has switched off AI, so these documents are not used now."}
        </p>
      )}
      <KeepWorking isPending={documents.some((row) => row.pending)} />
      <AddDocument own />

      <section className={cardClassName} aria-labelledby="documents-list">
        <h2 id="documents-list" className="text-base font-semibold">
          Your documents
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          <Space
            label="Space used"
            used={bytes}
            most={OWN_TOTAL_BYTES}
            text={`${bytes ? megabytes(bytes) : "0 MB"} of ${megabytes(OWN_TOTAL_BYTES)}`}
          />
          <Space
            label="Pieces of text"
            used={pieces}
            most={OWN_MAX_PIECES}
            text={`${pieces} of ${OWN_MAX_PIECES}`}
          />
        </dl>
        {documents.length === 0 ? (
          <p className="mt-5 text-sm text-zinc-500">
            There are no documents yet. Add the first one above.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
            {documents.map((document) => (
              <DocumentCard key={document.id} document={{ ...document, next: null }} own />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
