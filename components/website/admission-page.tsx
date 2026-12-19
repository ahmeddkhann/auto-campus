import { PublicAdmissionForm } from "@/components/website/admission-form";
import { listClassesForAdmission } from "@/lib/dal/admissions";
import { SITE_TEXT, type Language } from "@/lib/website/words";

export async function AdmissionPage({ lang }: { lang: Language }) {
  const classes = await listClassesForAdmission();
  const t = SITE_TEXT[lang].form;

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
      <p className="mt-4 leading-relaxed text-zinc-600 dark:text-zinc-300">
        {t.intro}
      </p>
      <div className="mt-8">
        <PublicAdmissionForm
          lang={lang}
          classes={classes.map((c) => ({ id: c.id, label: c.name }))}
        />
      </div>
    </div>
  );
}
