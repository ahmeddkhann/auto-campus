import {
  BookOpen,
  Briefcase,
  Bus,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  FileUp,
  Heart,
  LayoutGrid,
  Monitor,
  Presentation,
  Star,
  Trophy,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { IconKey } from "@/lib/website/home-sections";

const ICON: Record<IconKey, LucideIcon> = {
  form: ClipboardList,
  classes: LayoutGrid,
  calendar: CalendarCheck,
  book: BookOpen,
  money: Wallet,
  work: Briefcase,
  office: UserCog,
  teacher: Presentation,
  people: Users,
  document: FileUp,
  check: CircleCheck,
  bus: Bus,
  heart: Heart,
  star: Star,
  sport: Trophy,
  computer: Monitor,
};

export function SectionIcon({ icon }: { icon: IconKey }) {
  const Icon = ICON[icon];
  return <Icon className="h-5 w-5" aria-hidden="true" />;
}
