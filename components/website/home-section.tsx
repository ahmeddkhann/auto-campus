import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";

import { SectionIcon } from "@/components/website/section-icon";
import type { HomeSection } from "@/lib/website/home-sections";
import { SITE_TEXT, pathIn, type Language } from "@/lib/website/words";

type Props = { section: HomeSection; lang: Language };

/** One part of the home page, drawn by its kind. */
export function HomeSectionBlock(props: Props) {
  switch (props.section.kind) {
    case "cards":
      return <Cards {...props} />;
    case "lists":
      return <Lists {...props} />;
    case "steps":
      return <Steps {...props} />;
    default:
      return <TextBlock {...props} />;
  }
}

function Heading({ section: { label, title, text } }: { section: HomeSection }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {label ? (
        <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand-accent">
          {label}
        </p>
      ) : null}
      <h2 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {text ? (
        <p className="mt-4 whitespace-pre-line break-words text-zinc-600 dark:text-zinc-400">
          {text}
        </p>
      ) : null}
    </div>
  );
}

function Cards({ section }: Props) {
  return (
    <section
      id={section.id}
      data-part={section.id}
      className="scroll-mt-20 border-t border-zinc-100 bg-zinc-50/70 py-20 sm:py-24 dark:border-zinc-900 dark:bg-zinc-900/40"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Heading section={section} />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {section.cards.map(({ id, icon, title, text }) => (
            <div
              key={id}
              className="rounded-2xl border border-zinc-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 text-brand-text">
                <SectionIcon icon={icon} />
              </span>
              <h3 className="mt-5 break-words font-semibold">{title}</h3>
              <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Lists({ section }: Props) {
  return (
    <section
      id={section.id}
      data-part={section.id}
      className="scroll-mt-20 border-t border-zinc-100 py-20 sm:py-24 dark:border-zinc-900"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Heading section={section} />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {section.cards.map(({ id, icon, title, text }) => (
            <div
              key={id}
              className="rounded-2xl border border-zinc-200 p-6 sm:p-7 dark:border-zinc-800"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900">
                  <SectionIcon icon={icon} />
                </span>
                <h3 className="min-w-0 break-words text-lg font-semibold">
                  {title}
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {text
                  .split("\n")
                  .filter((point) => point.trim())
                  .map((point, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2.5 text-sm text-zinc-600 dark:text-zinc-400"
                    >
                      <CircleCheck
                        className="mt-[0.35lh] h-4 w-4 shrink-0 -translate-y-1/4 text-brand-accent"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{point}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Steps({ section, lang }: Props) {
  const { id, title, text, button, cards } = section;
  return (
    <section
      id={id}
      data-part={id}
      className="scroll-mt-20 px-5 py-10 sm:px-8 sm:py-12"
    >
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-linear-to-br/srgb from-brand-from to-brand-to px-6 py-12 text-brand-on ring-1 ring-inset ring-black/10 dark:ring-white/15 sm:px-12 sm:py-16">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-shade/10 blur-2xl"
        />
        <div
          className={`relative grid gap-10 ${
            cards.length > 0 ? "lg:grid-cols-[1fr_1.3fr] lg:items-center" : ""
          }`}
        >
          <div
            className={`min-w-0 text-center ${cards.length > 0 ? "lg:text-start" : ""}`}
          >
            <h2 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
              {title}
            </h2>
            {text ? (
              <p className="mt-4 whitespace-pre-line break-words">{text}</p>
            ) : null}
            {button ? (
              <Link
                href={pathIn(lang, "/admission")}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-on px-7 py-3.5 font-medium text-brand-from transition hover:opacity-90 sm:w-auto"
              >
                {button}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {cards.length > 0 ? (
            <ol className="grid gap-4 sm:grid-cols-3">
              {cards.map((card, index) => (
                <li
                  key={card.id}
                  className="min-w-0 rounded-2xl bg-brand-shade/10 p-5 ring-1 ring-brand-on/20"
                >
                  <div className="flex items-center justify-between">
                    <SectionIcon icon={card.icon} />
                    <span className="text-xs font-semibold">
                      {SITE_TEXT[lang].step(index + 1)}
                    </span>
                  </div>
                  <h3 className="mt-4 break-words font-semibold">{card.title}</h3>
                  <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed">
                    {card.text}
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function TextBlock({ section }: Props) {
  const { id, label, title, text, imageUrl, layout } = section;
  const hasImage = layout !== "text" && imageUrl !== "";

  return (
    <section
      id={id}
      data-part={id}
      className="scroll-mt-20 border-t border-zinc-100 py-16 sm:py-20 dark:border-zinc-900"
    >
      <div
        className={`mx-auto px-5 sm:px-8 ${
          hasImage
            ? "grid max-w-6xl items-center gap-8 md:grid-cols-2 md:gap-14"
            : "max-w-3xl text-center"
        }`}
      >
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded to Supabase storage
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className={`aspect-4/3 w-full rounded-2xl object-cover ${
              layout === "image-right" ? "md:order-last" : ""
            }`}
          />
        ) : null}
        <div className="min-w-0">
          {label ? (
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand-accent">
              {label}
            </p>
          ) : null}
          <h2 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h2>
          {text ? (
            <p className="mt-5 whitespace-pre-line break-words leading-relaxed text-zinc-600 dark:text-zinc-300">
              {text}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
