"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { AdminHeader } from "@/components/layout/admin-header";
import { AdminSidebar } from "@/components/layout/admin-sidebar";

function titleFromPath(pathname: string) {
  if (pathname === "/admin") return "Dashboard";
  if (pathname.startsWith("/admin/teachers/assignments")) return "Teacher assignments";
  if (pathname.startsWith("/admin/teachers/new")) return "Add teacher";
  if (pathname.startsWith("/admin/teachers/")) return "Edit teacher";
  if (pathname.startsWith("/admin/teachers")) return "Teachers";
  if (pathname.startsWith("/admin/head-teachers")) return "Head teachers";
  if (pathname.startsWith("/admin/students/new")) return "Add student";
  if (pathname.startsWith("/admin/students/")) return "Student detail";
  if (pathname.startsWith("/admin/students")) return "Students";
  if (pathname.startsWith("/admin/admins/new")) return "Add admin";
  if (pathname.startsWith("/admin/admins")) return "Admins";
  if (pathname.startsWith("/admin/classes/sections/")) return "Manage section";
  if (pathname.startsWith("/admin/classes")) return "Classes";
  if (pathname.startsWith("/admin/subjects")) return "Courses";
  if (pathname.startsWith("/admin/vehicles/")) return "Edit vehicle";
  if (pathname.startsWith("/admin/vehicles")) return "Vehicles";
  if (pathname.startsWith("/admin/attendance/teachers/history"))
    return "Teacher attendance history";
  if (pathname.startsWith("/admin/attendance/reports"))
    return "Attendance reports";
  if (pathname.startsWith("/admin/attendance/teachers"))
    return "Teacher attendance";
  if (pathname.startsWith("/admin/staff/principal")) return "Principal";
  if (pathname.startsWith("/admin/staff/new")) return "Add support staff";
  if (pathname.startsWith("/admin/staff/")) return "Edit support staff";
  if (pathname.startsWith("/admin/staff")) return "Support staff";
  if (pathname.startsWith("/admin/scholarships")) return "Scholarships";
  if (pathname.startsWith("/admin/fines")) return "Fines";
  if (pathname.startsWith("/admin/fees/structures")) return "Tuition fees";
  if (pathname.startsWith("/admin/fees/generate")) return "Generate fees";
  if (pathname.startsWith("/admin/fees/collection")) return "Fee collection";
  if (pathname.startsWith("/admin/fees/reports")) return "Fee reports";
  if (pathname.startsWith("/admin/fees")) return "Fees";
  if (pathname.startsWith("/admin/salaries/payments")) return "Salary payments";
  if (pathname.startsWith("/admin/salaries")) return "Salaries";
  if (pathname.startsWith("/admin/maintenance")) return "Maintenance";
  if (pathname === "/admin/admissions/review") return "Review with AI";
  if (pathname.startsWith("/admin/admissions/")) return "Review admission";
  if (pathname.startsWith("/admin/admissions")) return "Admissions";
  if (pathname.startsWith("/admin/reports/lists")) return "Lists and reports";
  if (pathname.startsWith("/admin/reports")) return "Financial report";
  if (pathname.startsWith("/admin/website")) return "Website";
  if (pathname.startsWith("/admin/ai/actions")) return "AI action log";
  if (pathname.startsWith("/admin/ai")) return "AI settings";
  if (pathname.startsWith("/admin/profile")) return "My profile";
  return "Admin";
}


export function AdminShell({
  userName,
  avatarUrl,
  children,
}: {
  userName: string;
  avatarUrl: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-900 print:block print:bg-white">
      <AdminSidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          title={titleFromPath(pathname)}
          userName={userName}
          avatarUrl={avatarUrl}
          onMenuClick={() => setOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 print:p-0">{children}</main>
      </div>
    </div>
  );
}
