import Link from "next/link";

import { ConfirmButton } from "@/components/ui/confirm-button";
import { deleteSection } from "@/actions/classes";
import {
  buttonSecondaryClassName,
  cardClassName,
} from "@/components/ui/field";
import { listClassesWithSections } from "@/lib/dal/classes";

import { AdmissionRulesForm } from "./admission-rules-form";
import { CreateSectionForm } from "./create-section-form";

export const instant = false;

export default async function AdminClassesPage() {
  const classes = await listClassesWithSections();

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Add sections to each class. Then press Manage on a section to choose its
        subjects, teachers and head teacher.
      </p>

      <CreateSectionForm
        classes={classes.map((item) => ({ id: item.id, name: item.name }))}
      />

      <div className="space-y-4">
        {classes.map((item) => {
          const sections = Array.isArray(item.sections) ? item.sections : [];

          return (
            <section key={item.id} className={cardClassName}>
              <div className="mb-4">
                <h2 className="text-lg font-semibold">{item.name}</h2>
                <p className="text-sm text-zinc-500">
                  {sections.length} section{sections.length === 1 ? "" : "s"}
                  {item.min_age || item.max_age
                    ? ` · ages ${item.min_age ?? "any"} to ${item.max_age ?? "any"}`
                    : ""}
                </p>
              </div>

              {sections.length === 0 ? (
                <p className="text-sm text-zinc-500">No sections yet.</p>
              ) : (
                <ul className="space-y-2">
                  {sections.map((section) => (
                    <li
                      key={section.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                    >
                      <span className="text-sm font-medium">
                        Section {section.name}
                        {section.capacity ? (
                          <span className="ml-2 font-normal text-zinc-500">
                            {section.capacity} places
                          </span>
                        ) : null}
                      </span>
                      <div className="flex gap-2">
                        <Link
                          href={`/admin/classes/sections/${section.id}`}
                          className={buttonSecondaryClassName}
                        >
                          Manage
                        </Link>
                        <ConfirmButton
                          action={deleteSection}
                          fields={{ id: section.id }}
                          question={`Delete section ${section.name}?`}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <AdmissionRulesForm
                // Starts again from the saved values after each save.
                key={JSON.stringify([item.min_age, item.max_age, sections.map((s) => s.capacity)])}
                classId={item.id}
                minAge={item.min_age}
                maxAge={item.max_age}
                sections={sections.map(({ id, name, capacity }) => ({ id, name, capacity }))}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
