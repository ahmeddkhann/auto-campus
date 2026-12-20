import { ParentChat } from "@/components/ai/parent-chat";
import { isParentChatOn } from "@/lib/dal/ai";
import { getPublicSite } from "@/lib/dal/settings";
import { siteTheme } from "@/lib/utils/site-theme";
import { siteIn } from "@/lib/website/content";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-4 py-12 dark:bg-zinc-950">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          {children}
        </div>
      </main>
      <PublicChat />
    </>
  );
}

/** The chat of the public website, in the school's colours. */
async function PublicChat() {
  // Nobody is kept from signing in because the chat could not be loaded.
  const site = await isParentChatOn()
    .then(async (on) => (on ? siteIn(await getPublicSite(), "en") : null))
    .catch(() => null);
  if (!site) return null;
  return (
    <div
      className="site-theme dark:scheme-dark"
      style={siteTheme(site.colors) as React.CSSProperties}
    >
      <ParentChat school={site.name} lang="en" />
    </div>
  );
}
