import { connection } from "next/server";

import { AddDocument } from "@/components/documents/add-document";
import { DocumentCard } from "@/components/documents/document-card";
import { KeepWorking } from "@/components/documents/keep-working";
import { Space } from "@/components/documents/space";
import { FormAlert } from "@/components/ui/form-alert";
import { cardClassName } from "@/components/ui/field";
import { getAiSettings } from "@/lib/dal/ai";
import { listDocuments } from "@/lib/dal/documents";
import { megabytes } from "@/lib/documents/limits";

import { DocumentsSwitch } from "./documents-switch";
import { TryQuestion } from "./try-question";

export const instant = false;
// Trying a question loads the model the first time.
export const maxDuration = 60;

export default async function DocumentsPage() {
  await connection(); // The status changes from one moment to the next.
  const [{ documents, isPending, space }, settings] = await Promise.all([
    listDocuments(),
    getAiSettings(),
  ]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Upload the school&apos;s rules, fee policy, transport details and
        similar documents. The AI answers questions from them and says which
        document it used.
      </p>
      <KeepWorking isPending={isPending} />

      <section className={cardClassName} aria-labelledby="documents-use">
        <h2 id="documents-use" className="text-base font-semibold">
          Use in the chats
        </h2>
        <DocumentsSwitch on={settings.documents} />
        {settings.documents && !settings.enabled ? (
          <div className="mt-3">
            <FormAlert error="AI features are switched off, so nobody gets answers yet. Switch them on under AI settings." />
          </div>
        ) : null}
      </section>

      <AddDocument />

      <section className={cardClassName} aria-labelledby="documents-list">
        <h2 id="documents-list" className="text-base font-semibold">
          Your documents
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          <Space
            label="Space used"
            used={space.bytes}
            most={space.maxBytes}
            text={`${space.bytes ? megabytes(space.bytes) : "0 MB"} of ${megabytes(space.maxBytes)}`}
          />
          <Space
            label="Pieces of text"
            used={space.pieces}
            most={space.maxPieces}
            text={`${space.pieces.toLocaleString("en")} of ${space.maxPieces.toLocaleString("en")}`}
          />
        </dl>
        {space.teachers > 0 ? (
          <p className="mt-2 text-xs text-zinc-500">
            Teachers&apos; own documents use {megabytes(space.teachers)} of this
            space. Only the teacher who added one gets answers from it.
          </p>
        ) : null}
        {documents.length === 0 ? (
          <p className="mt-5 text-sm text-zinc-500">
            There are no documents yet. Add the first one above.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
            {documents.map((document) => (
              <DocumentCard key={document.id} document={document} />
            ))}
          </ul>
        )}
      </section>

      {documents.some(({ status }) => status === "ready") ? <TryQuestion /> : null}
    </div>
  );
}
