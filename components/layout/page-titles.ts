/** The title of every page of the admin and teacher panel, by its address. */

export function adminTitle(pathname: string) {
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
  if (pathname.startsWith("/admin/fees/generate")) return "Create monthly fees";
  if (pathname.startsWith("/admin/fees/collection")) return "Fee collection";
  if (pathname.startsWith("/admin/fees/reminders")) return "Fee reminders";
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
  if (pathname.startsWith("/admin/ai/documents")) return "School documents";
  if (pathname.startsWith("/admin/ai")) return "AI settings";
  if (pathname.startsWith("/admin/profile")) return "My profile";
  return "Admin";
}

export function teacherTitle(pathname: string) {
  if (pathname === "/teacher") return "Dashboard";
  if (pathname.startsWith("/teacher/classes/")) return "Class section";
  if (pathname.startsWith("/teacher/classes")) return "My classes";
  if (pathname.startsWith("/teacher/students")) return "Students";
  if (pathname.startsWith("/teacher/tests/new")) return "Create test";
  if (pathname.startsWith("/teacher/tests/")) return "Test marks";
  if (pathname.startsWith("/teacher/tests")) return "Tests";
  if (pathname.startsWith("/teacher/papers/new")) return "New paper";
  if (pathname.startsWith("/teacher/papers/")) return "Paper";
  if (pathname.startsWith("/teacher/papers")) return "Papers";
  if (pathname.startsWith("/teacher/documents")) return "My documents";
  if (pathname.startsWith("/teacher/exams/new")) return "Create exam";
  if (pathname.startsWith("/teacher/exams/")) return "Exam marks";
  if (pathname.startsWith("/teacher/exams")) return "Exams";
  if (pathname.startsWith("/teacher/attendance/history"))
    return "Attendance history";
  if (pathname.startsWith("/teacher/attendance")) return "Student attendance";
  if (pathname.startsWith("/teacher/my-attendance")) return "My attendance";
  if (pathname.startsWith("/teacher/salary")) return "My salary";
  if (pathname.startsWith("/teacher/profile")) return "Profile";
  return "Teacher";
}

/** Parts of an address that are not a page of their own. */
const NOT_PAGES = new Set([
  "/admin/attendance",
  "/admin/classes/sections",
  "/admin/fees",
  "/admin/reports",
]);

/** The way from the dashboard to a page, for the links above it. */
export function crumbsFor(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const titleOf = parts[0] === "admin" ? adminTitle : teacherTitle;
  return parts
    .map((_, n) => `/${parts.slice(0, n + 1).join("/")}`)
    .filter((href) => !NOT_PAGES.has(href))
    .map((href) => ({ href, title: titleOf(href) }));
}
