import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Briefcase,
  Bus,
  ClipboardCheck,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Mail,
  Shield,
  Sparkles,
  UserCircle,
  UserCog,
  Users,
  School,
  Wrench,
  Banknote,
  ChartColumn,
  ListFilter,
  Wallet,
} from "lucide-react";

export type AdminNavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  matchPrefix?: string;
};

export type AdminModuleId =
  | "admissions"
  | "students"
  | "teachers"
  | "courses"
  | "management"
  | "finance"
  | "reports"
  | "website"
  | "ai"
  | "profiles";

export type AdminModule = {
  id: AdminModuleId;
  label: string;
  icon: LucideIcon;
  href: string;
  links: AdminNavLink[];
};

export const adminDashboardLink: AdminNavLink = {
  href: "/admin",
  label: "Dashboard",
  icon: LayoutDashboard,
  exact: true,
};

export const adminModules: AdminModule[] = [
  {
    id: "admissions",
    label: "Admissions",
    icon: FileText,
    href: "/admin/admissions",
    links: [
      {
        href: "/admin/admissions",
        label: "All admissions",
        icon: FileText,
        exact: true,
      },
      {
        href: "/admin/admissions/review",
        label: "Review with AI",
        icon: Sparkles,
        exact: true,
      },
    ],
  },
  {
    id: "students",
    label: "Students",
    icon: GraduationCap,
    href: "/admin/students",
    links: [
      {
        href: "/admin/students",
        label: "View students",
        icon: GraduationCap,
        matchPrefix: "/admin/students",
      },
      {
        href: "/admin/classes",
        label: "Classes & sections",
        icon: School,
        matchPrefix: "/admin/classes",
      },
      {
        href: "/admin/fees/structures",
        label: "Tuition fees",
        icon: CreditCard,
        exact: true,
      },
      {
        href: "/admin/vehicles",
        label: "Transport fees",
        icon: Bus,
        matchPrefix: "/admin/vehicles",
      },
      {
        href: "/admin/fines",
        label: "Fines",
        icon: Banknote,
        matchPrefix: "/admin/fines",
      },
      {
        href: "/admin/scholarships",
        label: "Scholarships",
        icon: CreditCard,
        matchPrefix: "/admin/scholarships",
      },
    ],
  },
  {
    id: "teachers",
    label: "Teachers",
    icon: Users,
    href: "/admin/teachers",
    links: [
      {
        href: "/admin/teachers",
        label: "Teachers",
        icon: Users,
        matchPrefix: "/admin/teachers",
      },
      {
        href: "/admin/teachers/assignments",
        label: "Assignments",
        icon: ClipboardCheck,
        exact: true,
      },
      {
        href: "/admin/head-teachers",
        label: "Head teachers",
        icon: UserCog,
        matchPrefix: "/admin/head-teachers",
      },
      {
        href: "/admin/attendance/teachers",
        label: "Teacher attendance",
        icon: ClipboardCheck,
        matchPrefix: "/admin/attendance",
      },
      {
        href: "/admin/salaries",
        label: "Salaries",
        icon: Banknote,
        matchPrefix: "/admin/salaries",
      },
    ],
  },
  {
    id: "courses",
    label: "Courses",
    icon: BookOpen,
    href: "/admin/subjects",
    links: [
      {
        href: "/admin/subjects",
        label: "Subjects",
        icon: BookOpen,
        matchPrefix: "/admin/subjects",
      },
    ],
  },
  {
    id: "management",
    label: "Management",
    icon: Briefcase,
    href: "/admin/staff",
    links: [
      {
        href: "/admin/staff",
        label: "Support staff",
        icon: Users,
        matchPrefix: "/admin/staff",
      },
      {
        href: "/admin/staff/principal",
        label: "Principal",
        icon: UserCog,
        exact: true,
      },
      {
        href: "/admin/vehicles",
        label: "Vehicles",
        icon: Bus,
        matchPrefix: "/admin/vehicles",
      },
      {
        href: "/admin/maintenance",
        label: "Maintenance",
        icon: Wrench,
        matchPrefix: "/admin/maintenance",
      },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    icon: Wallet,
    href: "/admin/fees/collection",
    links: [
      {
        href: "/admin/fees/collection",
        label: "Fee collection",
        icon: CreditCard,
        exact: true,
      },
      {
        href: "/admin/fees/generate",
        label: "Create monthly fees",
        icon: CreditCard,
        exact: true,
      },
      {
        href: "/admin/fees/reminders",
        label: "Fee reminders",
        icon: Mail,
        exact: true,
      },
      {
        href: "/admin/fees/reports",
        label: "Fee reports",
        icon: CreditCard,
        exact: true,
      },
      {
        href: "/admin/fines",
        label: "Fines",
        icon: Banknote,
        matchPrefix: "/admin/fines",
      },
      {
        href: "/admin/salaries",
        label: "Salaries",
        icon: Banknote,
        exact: true,
      },
      {
        href: "/admin/salaries/payments",
        label: "Salary payments",
        icon: Banknote,
        exact: true,
      },
      {
        href: "/admin/maintenance",
        label: "Maintenance",
        icon: Wrench,
        matchPrefix: "/admin/maintenance",
      },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    icon: ChartColumn,
    href: "/admin/reports/finance",
    links: [
      {
        href: "/admin/reports/finance",
        label: "Financial report",
        icon: ChartColumn,
        exact: true,
      },
      {
        href: "/admin/reports/lists",
        label: "Lists and reports",
        icon: ListFilter,
        exact: true,
      },
    ],
  },
  {
    id: "website",
    label: "Website",
    icon: Globe,
    href: "/admin/website",
    links: [
      {
        href: "/admin/website",
        label: "Website editor",
        icon: Globe,
        matchPrefix: "/admin/website",
      },
    ],
  },
  {
    id: "ai",
    label: "AI",
    icon: Sparkles,
    href: "/admin/ai",
    links: [
      {
        href: "/admin/ai",
        label: "AI settings",
        icon: Sparkles,
        exact: true,
      },
      {
        href: "/admin/ai/documents",
        label: "Documents",
        icon: FileText,
        exact: true,
      },
      {
        href: "/admin/ai/actions",
        label: "AI requests",
        icon: ClipboardCheck,
        exact: true,
      },
    ],
  },
  {
    id: "profiles",
    label: "Profiles",
    icon: UserCircle,
    href: "/admin/profile",
    links: [
      {
        href: "/admin/profile",
        label: "My profile",
        icon: UserCircle,
        matchPrefix: "/admin/profile",
      },
      {
        href: "/admin/admins",
        label: "Admins",
        icon: Shield,
        matchPrefix: "/admin/admins",
      },
    ],
  },
];

/** Primary module when a path is shared across modules. */
export function primaryModuleForPath(pathname: string): AdminModuleId | null {
  if (pathname === "/admin" || pathname === "/admin/") return null;

  if (pathname.startsWith("/admin/admissions")) return "admissions";

  if (
    pathname.startsWith("/admin/fees/collection") ||
    pathname.startsWith("/admin/fees/generate") ||
    pathname.startsWith("/admin/fees/reminders") ||
    pathname.startsWith("/admin/fees/reports")
  ) {
    return "finance";
  }
  if (pathname.startsWith("/admin/fees/structures")) return "students";
  if (pathname.startsWith("/admin/fees")) return "finance";

  if (pathname.startsWith("/admin/fines")) return "students";
  if (pathname.startsWith("/admin/scholarships")) return "students";
  if (pathname.startsWith("/admin/students")) return "students";
  if (pathname.startsWith("/admin/classes")) return "students";

  if (pathname.startsWith("/admin/vehicles")) return "management";
  if (pathname.startsWith("/admin/maintenance")) return "management";
  if (pathname.startsWith("/admin/staff")) return "management";

  if (pathname.startsWith("/admin/salaries")) return "teachers";
  if (pathname.startsWith("/admin/teachers")) return "teachers";
  if (pathname.startsWith("/admin/head-teachers")) return "teachers";
  if (pathname.startsWith("/admin/attendance")) return "teachers";

  if (pathname.startsWith("/admin/subjects")) return "courses";

  if (pathname.startsWith("/admin/reports")) return "reports";
  if (pathname.startsWith("/admin/website")) return "website";
  if (pathname.startsWith("/admin/ai")) return "ai";
  if (pathname.startsWith("/admin/profile")) return "profiles";
  if (pathname.startsWith("/admin/admins")) return "profiles";

  return null;
}

export function getAdminModule(id: AdminModuleId): AdminModule | undefined {
  return adminModules.find((module) => module.id === id);
}

export function isNavLinkActive(
  pathname: string,
  href: string,
  exact?: boolean,
  matchPrefix?: string
) {
  if (exact) return pathname === href;
  const prefix = matchPrefix ?? href;
  if (pathname === prefix) return true;
  if (pathname.startsWith(`${prefix}/`)) {
    if (
      prefix === "/admin/teachers" &&
      pathname.startsWith("/admin/teachers/assignments")
    ) {
      return false;
    }
    if (
      prefix === "/admin/staff" &&
      pathname.startsWith("/admin/staff/principal")
    ) {
      return false;
    }
    if (
      prefix === "/admin/salaries" &&
      pathname.startsWith("/admin/salaries/payments")
    ) {
      return false;
    }
    return true;
  }
  return false;
}
