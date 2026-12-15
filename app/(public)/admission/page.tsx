import type { Metadata } from "next";

import { listClassesForAdmission } from "@/lib/dal/admissions";

import { PublicAdmissionForm } from "./admission-form";

export const metadata: Metadata = { title: "Admissions" };

export const instant = false;

export default async function AdmissionPage() {
  const classes = await listClassesForAdmission();

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Admissions
      </h1>
      <p className="mt-4 leading-relaxed text-zinc-600 dark:text-zinc-300">
        Submit an enrolment application. An administrator will review it and
        place the student in a class section if approved.
      </p>

      <div className="mt-8">
        <PublicAdmissionForm
          classes={classes.map((c) => ({ id: c.id, label: c.name }))}
        />
      </div>
    </div>
  );
}
