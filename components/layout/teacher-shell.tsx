"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { teacherTitle } from "@/components/layout/page-titles";
import { TeacherHeader } from "@/components/layout/teacher-header";
import { TeacherSidebar } from "@/components/layout/teacher-sidebar";
import { Toaster } from "@/components/ui/toaster";

export function TeacherShell({
  userName,
  avatarUrl,
  showAttendanceNav,
  children,
}: {
  userName: string;
  avatarUrl: string | null;
  showAttendanceNav: boolean;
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
        <main className="flex-1 p-4 sm:p-6 print:p-0">
          <Breadcrumbs pathname={pathname} />
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}
