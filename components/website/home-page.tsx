import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  FileUp,
  LayoutGrid,
  Presentation,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

import { CustomSectionBlock } from "@/components/website/custom-section";
import { DEFAULT_HERO_TEXT, type SiteContent } from "@/lib/website/content";

const features = [
  {
    icon: ClipboardList,
    title: "Online admissions",
    text: "Parents apply from any device and attach documents. The office reviews, approves and places students in a section.",
  },
  {
    icon: LayoutGrid,
    title: "Classes & sections",
    text: "Organise classes, sections and subjects, assign teachers and appoint head teachers in a few clicks.",
  },
  {
    icon: CalendarCheck,
    title: "Attendance",
    text: "Head teachers mark daily student attendance, and the office tracks teacher attendance with clear reports.",
  },
  {
    icon: BookOpen,
    title: "Tests & exams",
    text: "Teachers create tests and exams for their own classes and enter marks, building a full history per student.",
  },
  {
    icon: Wallet,
    title: "Fees & scholarships",
    text: "Monthly tuition and transport fees, partial payments, fines and scholarships, all in one ledger.",
  },
  {
    icon: Briefcase,
    title: "Staff & salaries",
    text: "Teachers, support staff and the principal in one place, with monthly salary runs and bonuses.",
  },
];

const roles = [
  {
    icon: UserCog,
    title: "For administrators",
    points: [
      "Run admissions, classes and staff",
      "Collect fees and process salaries",
      "See attendance and finance reports",
    ],
  },
  {
    icon: Presentation,
    title: "For teachers",
    points: [
      "See assigned classes and students",
      "Create tests and enter marks",
      "Mark attendance as head teacher",
    ],
  },
  {
    icon: Users,
    title: "For parents",
    points: [
      "Apply for admission online",
      "Upload documents securely",
      "Hear back from the school office",
    ],
  },
];

const steps = [
  {
    icon: ClipboardList,
    title: "Fill in the form",
    text: "Student and parent details, and the class you are applying for.",
  },
  {
    icon: FileUp,
    title: "Attach documents",
    text: "Birth certificate or previous report card, as PDF or photo.",
  },
  {
    icon: CircleCheck,
    title: "Get a decision",
    text: "The school office reviews your application and contacts you.",
  },
];

/** Decorative product preview for the hero (not real data). */
function DashboardPreview() {
  const rows = [
    { name: "Ayesha K.", status: "Present", tone: "emerald" },
    { name: "Bilal A.", status: "Present", tone: "emerald" },
    { name: "Fatima R.", status: "Leave", tone: "amber" },
    { name: "Hamza S.", status: "Present", tone: "emerald" },
  ] as const;

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md sm:mb-8 lg:max-w-none">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-brand-primary/25 via-brand-secondary/20 to-transparent blur-2xl" />

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-500">Class 5 · Section A</p>
            <p className="font-semibold text-zinc-900 dark:text-white">
              Today&apos;s attendance
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            Saved
          </span>
        </div>

        <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between py-2.5">
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {row.name[0]}
                </span>
                <span className="text-sm text-zinc-700 dark:text-zinc-200">
                  {row.name}
                </span>
              </span>
              <span
                className={`text-xs font-medium ${
                  row.tone === "emerald"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {row.status}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute -bottom-14 -left-4 hidden w-52 rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg shadow-zinc-900/10 sm:block lg:-left-10 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-medium text-zinc-500">Fee collection</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-full w-3/4 rounded-full bg-linear-to-r/srgb from-brand-text to-brand-text-2" />
        </div>
        <p className="mt-2 text-xs text-zinc-500">This month</p>
      </div>

      <div className="absolute -right-3 -top-5 hidden items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 shadow-lg shadow-zinc-900/10 sm:flex lg:-right-6 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
        <ClipboardList className="h-4 w-4 text-brand-text" />
        New admission received
      </div>
    </div>
  );
}

/** The public home page. Also drawn by the editor preview, so no server code. */
export function HomePage({ site }: { site: SiteContent }) {
  const { name, tagline, heroText, heroImageUrl, show } = site;

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--brand-primary)_12%,transparent),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--brand-secondary)_18%,transparent),transparent_60%)]"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-28 lg:pt-24">
          <div className="min-w-0 text-center lg:text-left">
            {tagline ? (
              <p className="mb-6 inline-flex items-center gap-2 rounded-2xl border border-brand-primary/25 bg-brand-primary/10 px-3 py-1 text-xs font-medium text-brand-text">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-brand-accent"
                  aria-hidden="true"
                />
                {tagline}
              </p>
            ) : null}

            <h1
              className={`break-words font-bold tracking-tight ${
                name.length > 14
                  ? "text-4xl sm:text-5xl"
                  : "text-5xl sm:text-6xl lg:text-7xl"
              }`}
            >
              <span className="bg-linear-to-r/srgb from-brand-text to-brand-text-2 bg-clip-text text-transparent">
                {name}
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl whitespace-pre-line break-words text-lg leading-relaxed text-zinc-600 lg:mx-0 dark:text-zinc-300">
              {heroText || DEFAULT_HERO_TEXT}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                href="/admission"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r/srgb from-brand-from to-brand-to px-7 py-3.5 font-medium text-brand-on shadow-lg shadow-brand-primary/25 ring-1 ring-inset ring-black/10 dark:ring-white/15 transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"
              >
                Apply for admission
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-7 py-3.5 font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Staff sign in
              </Link>
            </div>
          </div>

          {heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded to Supabase storage
            <img
              src={heroImageUrl}
              alt=""
              className="mx-auto aspect-4/3 w-full max-w-xl rounded-2xl object-cover shadow-xl shadow-zinc-900/10 lg:max-w-none"
            />
          ) : (
            <DashboardPreview />
          )}
        </div>
      </section>

      {/* Features */}
      {show.features ? (
        <section
          id="features"
          className="scroll-mt-20 border-t border-zinc-100 bg-zinc-50/70 py-20 sm:py-24 dark:border-zinc-900 dark:bg-zinc-900/40"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-accent">
                Features
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Everything your school runs on
              </h2>
              <p className="mt-4 text-zinc-600 dark:text-zinc-400">
                Built around how schools actually work: classes and sections,
                head teachers, monthly fees and real paperwork.
              </p>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 text-brand-text">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Roles */}
      {show.roles ? (
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Made for everyone at school
              </h2>
              <p className="mt-4 text-zinc-600 dark:text-zinc-400">
                Each person sees what they need, and nothing they should not.
              </p>
            </div>

            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {roles.map(({ icon: Icon, title, points }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-zinc-200 p-6 sm:p-7 dark:border-zinc-800"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="text-lg font-semibold">{title}</h3>
                  </div>
                  <ul className="mt-5 space-y-3">
                    {points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-sm text-zinc-600 dark:text-zinc-400"
                      >
                        <CircleCheck
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                          aria-hidden="true"
                        />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {site.sections.map((section) => (
        <CustomSectionBlock key={section.id} section={section} />
      ))}

      {/* Admission CTA */}
      {show.admissions ? (
        <section className="px-5 py-10 sm:px-8 sm:py-12">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-linear-to-br/srgb from-brand-from to-brand-to px-6 py-12 text-brand-on ring-1 ring-inset ring-black/10 dark:ring-white/15 sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-shade/10 blur-2xl"
            />
            <div className="relative grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:items-center">
              <div className="text-center lg:text-left">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Admissions are open
                </h2>
                <p className="mt-4">
                  Apply online in a few minutes. No forms to print, no queues
                  at the office.
                </p>
                <Link
                  href="/admission"
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-on px-7 py-3.5 font-medium text-brand-from transition hover:opacity-90 sm:w-auto"
                >
                  Start your application
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <ol className="grid gap-4 sm:grid-cols-3">
                {steps.map(({ icon: Icon, title, text }, index) => (
                  <li
                    key={title}
                    className="rounded-2xl bg-brand-shade/10 p-5 ring-1 ring-brand-on/20"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span className="text-xs font-semibold">
                        Step {index + 1}
                      </span>
                    </div>
                    <h3 className="mt-4 font-semibold">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed">
                      {text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
