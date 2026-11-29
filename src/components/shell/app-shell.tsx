"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/app-context";
import { Logo } from "./logo";
import { NAV, isActive } from "./nav";
import { AssistantPanel, AssistantProvider, useAssistant } from "@/components/assistant/assistant-panel";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AssistantProvider>
      <ShellInner>{children}</ShellInner>
    </AssistantProvider>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { t } = useI18n();
  const { open: assistantOpen } = useAssistant();
  const [moreOpen, setMoreOpen] = useState(false);
  const presenting = path.includes("/present");

  if (presenting) return <>{children}</>;

  return (
    <div className="bg-warm-gradient min-h-dvh">
      <Sidebar />
      <div className={cn("transition-[padding] md:pl-64 print:!p-0", assistantOpen && "xl:pr-[400px]")}>
        <Topbar onMenu={() => setMoreOpen(true)} />
        <AnimatePresence mode="wait">
          <motion.main key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
            className="mx-auto max-w-6xl px-4 pb-28 pt-4 md:px-8 md:pb-12">
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
      <BottomNav onMore={() => setMoreOpen(true)} />
      <AssistantPanel />
      <AnimatePresence>
        {moreOpen && (
          <motion.div className="fixed inset-0 z-50 bg-black/40 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMoreOpen(false)}>
            <motion.nav initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-card p-4 pb-8" onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between"><b>{t("more")}</b><button onClick={() => setMoreOpen(false)} aria-label="Close" className="p-2"><X className="h-5 w-5" /></button></div>
              <div className="grid grid-cols-3 gap-2">
                {NAV.map((n) => (
                  <Link key={n.href} href={n.href} onClick={() => setMoreOpen(false)}
                    className={cn("flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center text-xs font-semibold", isActive(path, n.href) ? "bg-primary-soft text-primary" : "bg-bg-soft")}>
                    <n.icon className="h-6 w-6" />{t(n.key)}
                  </Link>
                ))}
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Sidebar() {
  const path = usePathname();
  const { t } = useI18n();
  const { school, className, profile } = useApp();
  return (
    <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card/80 backdrop-blur md:flex">
      <Link href="/" className="flex items-center gap-3 px-5 py-5">
        {school.logo_url ? <img src={school.logo_url} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <Logo />}
        <div className="leading-tight">
          <div className="text-lg font-extrabold">EMMS</div>
          <div className="text-xs text-muted">{school.name} · {className}</div>
        </div>
      </Link>
      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main">
        {NAV.map((n) => {
          const active = isActive(path, n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
              className={cn("relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors", active ? "text-primary" : "text-fg/75 hover:bg-bg-soft hover:text-fg")}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-primary-soft" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
              <n.icon className="relative h-5 w-5" />
              <span className="relative">{t(n.key)}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3">
        <div className="mb-2 px-2 text-sm">
          <div className="truncate font-bold">{profile.full_name ?? profile.email}</div>
          <div className="text-xs capitalize text-muted">{profile.role === "admin" ? "Class coordinator" : "Teacher"}</div>
        </div>
        <form action="/auth/signout" method="post">
          <button className="flex h-10 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-muted hover:bg-bg-soft hover:text-fg"><LogOut className="h-4 w-4" />{t("signOut")}</button>
        </form>
      </div>
    </aside>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { theme, setTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const { toggle } = useAssistant();
  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border/60 bg-bg/80 px-4 backdrop-blur md:px-8">
      <Link href="/" className="flex items-center gap-2 md:hidden"><Logo size={34} /><b className="text-lg">EMMS</b></Link>
      <div className="flex-1" />
      <button onClick={() => setLang(lang === "en" ? "hi" : "en")} className="h-10 rounded-xl border border-border bg-card px-3 text-sm font-bold" aria-label="Switch language">
        {lang === "en" ? "हिं" : "EN"}
      </button>
      <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card" aria-label="Toggle dark mode">
        <Sun className="h-5 w-5 dark:hidden" /><Moon className="hidden h-5 w-5 dark:block" />
      </button>
      <button onClick={toggle} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-rose-500 px-3 text-sm font-bold text-white shadow-md shadow-primary/30">
        <Bot className="h-5 w-5" /><span className="hidden sm:inline">{t("assistant")}</span>
      </button>
      <button onClick={onMenu} className="flex h-10 w-10 items-center justify-center rounded-xl md:hidden" aria-label="Menu"><Menu className="h-5 w-5" /></button>
    </header>
  );
}

function BottomNav({ onMore }: { onMore: () => void }) {
  const path = usePathname();
  const { t } = useI18n();
  const items = NAV.filter((n) => n.mobile);
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Main">
      {items.map((n) => {
        const active = isActive(path, n.href);
        return (
          <Link key={n.href} href={n.href} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold", active ? "text-primary" : "text-muted")}>
            <n.icon className={cn("h-6 w-6 transition-transform", active && "scale-110")} />
            <span className="max-w-full truncate px-1">{t(n.key).split(" ")[0]}</span>
          </Link>
        );
      })}
      <button onClick={onMore} className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold text-muted"><Menu className="h-6 w-6" />{t("more")}</button>
    </nav>
  );
}
