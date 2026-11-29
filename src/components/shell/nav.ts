import { Home, Library, Sparkles, FolderOpen, Users, BarChart3, CalendarCheck, MessageCircle, CalendarDays, Settings, type LucideIcon } from "lucide-react";
import type { DictKey } from "@/lib/i18n";

export const NAV: { href: string; key: DictKey; icon: LucideIcon; mobile?: boolean }[] = [
  { href: "/", key: "home", icon: Home, mobile: true },
  { href: "/library", key: "library", icon: Library },
  { href: "/create", key: "create", icon: Sparkles, mobile: true },
  { href: "/materials", key: "materials", icon: FolderOpen, mobile: true },
  { href: "/students", key: "students", icon: Users },
  { href: "/marks", key: "marks", icon: BarChart3, mobile: true },
  { href: "/attendance", key: "attendance", icon: CalendarCheck },
  { href: "/messages", key: "messages", icon: MessageCircle },
  { href: "/planner", key: "planner", icon: CalendarDays },
  { href: "/settings", key: "settings", icon: Settings },
];

export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
