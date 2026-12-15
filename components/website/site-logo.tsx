import { GraduationCap } from "lucide-react";

/** School logo, or the default cap icon when none is set. Decorative: the name sits beside it. */
export function SiteLogo({ logoUrl }: { logoUrl: string | null }) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- admin-set URL on any host
      <img
        src={logoUrl}
        alt=""
        className="h-9 w-9 shrink-0 rounded-xl object-contain"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1a56db] to-[#7e3af2] text-white shadow-sm shadow-blue-600/30">
      <GraduationCap className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}
