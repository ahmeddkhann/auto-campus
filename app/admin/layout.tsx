import { redirect } from "next/navigation";

import { AdminShell } from "@/components/layout/admin-shell";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import { verifySession } from "@/lib/dal/auth";
import { getAvatarUrl } from "@/lib/storage/avatars";

// Auth-gated shell reads the session cookie at request time.
export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await verifySession();

  if (!user || user.role !== "admin" || !profile) {
    redirect("/login?next=/admin");
  }

  const [avatarUrl, settings] = await Promise.all([
    getAvatarUrl(profile.avatar_url),
    // Without the settings there is no chat, but the panel still works.
    getAiSettings().catch(() => null),
  ]);

  return (
    <AdminShell
      userName={profile.full_name || profile.email}
      avatarUrl={avatarUrl}
      chat={settings !== null && isFeatureOn(settings, "admin_chat")}
    >
      {children}
    </AdminShell>
  );
}
