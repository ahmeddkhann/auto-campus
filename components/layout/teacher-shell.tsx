"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { ChatWidget } from "@/components/ai/chat-widget";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { teacherTitle } from "@/components/layout/page-titles";
import { TeacherHeader } from "@/components/layout/teacher-header";
import { TeacherSidebar } from "@/components/layout/teacher-sidebar";
import { Toaster } from "@/components/ui/toaster";

const CHAT_EXAMPLES = [
  "Which of my students are weak, and in which topics?",
  "Create a 20 mark test on fractions for next Monday",
  "Write a paper from my document: 10 multiple choice, 5 short questions",
  "Everyone in my class is present today",
];

export function TeacherShell({
  userName,
  avatarUrl,
  showAttendanceNav,
  chat,
  children,
}: {
  userName: string;
  avatarUrl: string | null;
  showAttendanceNav: boolean;
  /** Whether the school uses AI. */
  chat: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-900 print:block print:bg-white">
      <TeacherSidebar
        open={open}
        onClose={() => setOpen(false)}
        showAttendanceNav={showAttendanceNav}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <TeacherHeader
          title={teacherTitle(pathname)}
          userName={userName}
          avatarUrl={avatarUrl}
          onMenuClick={() => setOpen(true)}
        />
        <main
          // Room below, so the chat button never covers the last row.
          className={`flex-1 p-4 sm:p-6 print:p-0 ${chat ? "pb-24 sm:pb-24" : ""}`}
        >
          <Breadcrumbs pathname={pathname} />
          {children}
        </main>
      </div>
      {chat ? (
        <ChatWidget
          button="Ask AI"
          accentClassName="bg-emerald-600 text-white hover:bg-emerald-700"
          api="/api/teacher-chat"
          title="Ask AI"
          intro="Ask about your classes, or say what should be done. You see every change first, and nothing happens until you press Confirm."
          examples={CHAT_EXAMPLES}
        />
      ) : null}
      <Toaster />
    </div>
  );
}
