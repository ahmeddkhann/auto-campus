import type { CustomSection } from "@/lib/website/content";

/** One admin-written block on the home page. */
export function CustomSectionBlock({ section }: { section: CustomSection }) {
  const { title, text, imageUrl, layout } = section;
  const hasImage = layout !== "text" && imageUrl !== "";

  return (
    <section className="border-t border-zinc-100 py-16 sm:py-20 dark:border-zinc-900">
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
