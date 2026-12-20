import { redirect } from "next/navigation";

import { TeacherShell } from "@/components/layout/teacher-shell";
import { isFeatureOn } from "@/lib/ai/open";
import { getAiSettings } from "@/lib/dal/ai";
import {
  getTeacherIdForAuth,
  verifySession,
} from "@/lib/dal/auth";
import { listActiveHeadSections } from "@/lib/dal/teacher-panel";
import { getAvatarUrl } from "@/lib/storage/avatars";

export const instant = false;
// Confirm in the chat can write a whole paper, on whatever page it is open.
export const maxDuration = 300;

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await verifySession();

  if (!user || user.role !== "teacher" || !profile) {
    redirect("/login?next=/teacher");
  }

  const teacherId = await getTeacherIdForAuth();
  if (!teacherId) {
    redirect("/login?next=/teacher");
  }

  const [headSections, avatarUrl, settings] = await Promise.all([
    listActiveHeadSections(teacherId),
    getAvatarUrl(profile.avatar_url),
    // Without the settings there is no chat, but the panel still works.
    getAiSettings().catch(() => null),
  ]);

  return (
    <TeacherShell
      userName={profile.full_name || profile.email}
      avatarUrl={avatarUrl}
      showAttendanceNav={headSections.length > 0}
      chat={settings !== null && isFeatureOn(settings, "teacher_chat")}
    >
      {children}
    </TeacherShell>
  );
}
