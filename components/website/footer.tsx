import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";

import { SiteLogo } from "@/components/website/site-logo";
import { SOCIAL_PLATFORMS, type SiteContent } from "@/lib/website/content";
import { SITE_TEXT, pathIn, type Language } from "@/lib/website/words";

const linkClassName = "hover:text-zinc-900 dark:hover:text-white";

export function Footer({ site, lang }: { site: SiteContent; lang: Language }) {
  const t = SITE_TEXT[lang];
  const { name, logoUrl, contactEmail, contactPhone, address } = site;
  const socials = SOCIAL_PLATFORMS.filter(({ key }) => site.socialLinks[key]);
  const hasContact = contactEmail || contactPhone || address;

  return (
    <footer
      data-part="contact"
      className="border-t border-zinc-200 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        {hasContact ? (
          <address className="mb-8 flex flex-col gap-4 border-b border-zinc-200 pb-8 not-italic md:flex-row md:flex-wrap md:gap-x-10 dark:border-zinc-800">
            {contactEmail ? (
              <a
                href={`mailto:${contactEmail}`}
                className={`flex items-start gap-2 ${linkClassName}`}
              >
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{contactEmail}</span>
              </a>
            ) : null}
            {contactPhone ? (
              <a
                href={`tel:${contactPhone.replace(/[^+\d]/g, "")}`}
                className={`flex items-start gap-2 ${linkClassName}`}
              >
                <Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span dir="ltr">{contactPhone}</span>
              </a>
            ) : null}
            {address ? (
              <div className="flex max-w-md items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="whitespace-pre-line break-words">{address}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-1 inline-block underline underline-offset-2 ${linkClassName}`}
                  >
                    {t.openMap}
                  </a>
                </div>
              </div>
            ) : null}
          </address>
        ) : null}

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="flex min-w-0 max-w-full items-center gap-2.5 font-medium text-zinc-700 dark:text-zinc-300">
            <SiteLogo logoUrl={logoUrl} />
            <span className="min-w-0 break-words">{name}</span>
          </div>
          {socials.length > 0 ? (
            <ul
              aria-label={t.social}
              className="flex flex-wrap justify-center gap-x-5 gap-y-2"
            >
              {socials.map(({ key, label }) => (
                <li key={key}>
                  <a
                    href={site.socialLinks[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClassName}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          <nav aria-label={t.footer} className="flex shrink-0 gap-6">
            <Link href={pathIn(lang, "/admission")} className={linkClassName}>
              {t.admission}
            </Link>
            <Link href={pathIn(lang, "/about")} className={linkClassName}>
              {t.about}
            </Link>
            <Link href="/login" className={linkClassName}>
              {t.signIn}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
