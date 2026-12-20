"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { ChatWidget } from "@/components/ai/chat-widget";
import { AdminHeader } from "@/components/layout/admin-header";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { adminTitle } from "@/components/layout/page-titles";
import { Toaster } from "@/components/ui/toaster";

const CHAT_EXAMPLES = [
  "Send emails to all fee defaulters",
  "Mark all teachers present today",
  "Generate this month's fees for class 5",
  "Show me students with attendance below 75%",
];

export function AdminShell({
  userName,
  avatarUrl,
  chat,
  children,
}: {
  userName: string;
  avatarUrl: string | null;
  /** Whether the AI chat is switched on. */
  chat: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-900 print:block print:bg-white">
      <AdminSidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          title={adminTitle(pathname)}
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
          accentClassName="bg-blue-600 text-white hover:bg-blue-700"
          api="/api/admin-chat"
          title="Ask AI"
          intro="Ask about the school, or say what should be done. You see every change first, and nothing happens until you press Confirm."
          examples={CHAT_EXAMPLES}
        />
      ) : null}
      <Toaster />
    </div>
  );
}
