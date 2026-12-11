"use client";
import {
  Bell,
  BookOpenCheck,
  CalendarDays,
  Dumbbell,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  Sun,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isAdmin, isStaff, ROLE_LABEL, type Actor } from "@/server/actor";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";

type Tab = { href: string; label: string; icon: typeof Bell };

const STAFF_TABS: Tab[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/classes", label: "Classes", icon: Dumbbell },
  { href: "/sessions", label: "Sessions", icon: CalendarDays },
  { href: "/bookings", label: "Bookings", icon: BookOpenCheck },
  { href: "/members", label: "Members", icon: Users },
  { href: "/alerts", label: "Alerts", icon: Bell },
];
// Accounts takes the Alerts slot so the bar still fits; alerts stay on the bell, with its count.
const ADMIN_TABS: Tab[] = [
  ...STAFF_TABS.filter((t) => t.href !== "/alerts"),
  { href: "/accounts", label: "Accounts", icon: UserCog },
];
const INSTRUCTOR_TABS: Tab[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/my-sessions", label: "My sessions", icon: ListChecks },
  { href: "/sessions", label: "Schedule", icon: CalendarDays },
  { href: "/bookings", label: "Bookings", icon: BookOpenCheck },
  { href: "/pay", label: "My pay", icon: Wallet },
];

function isActive(pathname: string, href: string) {
  // Pay sits under Accounts for the admin; instructors have their own tab for it.
  if (href === "/accounts" && pathname === "/pay") return true;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({
  actor,
  alertCount,
  children,
}: {
  actor: Actor;
  alertCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // The tab just clicked lights up at once, without waiting for the server.
  const [clicked, setClicked] = useState<string | null>(null);
  useEffect(() => setClicked(null), [pathname]);
  const tabs = isAdmin(actor) ? ADMIN_TABS : isStaff(actor) ? STAFF_TABS : INSTRUCTOR_TABS;
  const initials = actor.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="min-h-screen md:p-10">
      <div className="mx-auto max-w-[1440px] overflow-hidden bg-shell md:rounded-xl">
        <header className="flex min-h-[88px] flex-wrap items-center gap-4 px-5 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-3 text-ink-on-shell" aria-label="Studio Booking, dashboard">
            <LogoMark />
            <span className="text-h3 hidden sm:inline">Studio Booking</span>
          </Link>

          <nav aria-label="Main" className="order-3 w-full md:order-none md:mx-auto md:w-auto">
            {/* relative: keeps the icon-only labels (sr-only is absolute) inside this scroll area on phones. */}
            <ul className="relative flex items-center gap-2 overflow-x-auto rounded-full bg-white/5 p-1.5">
              {tabs.map((t) => {
                const active = clicked ? clicked === t.href : isActive(pathname, t.href);
                const Icon = t.icon;
                return (
                  <li key={t.href}>
                    <Link
                      href={t.href}
                      title={t.label}
                      onClick={(e) => {
                        // Ctrl, Cmd, Shift and Alt clicks open elsewhere; this page stays put.
                        const here = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
                        if (here && pathname !== t.href) setClicked(t.href);
                      }}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "press flex h-11 items-center gap-2 rounded-full px-3.5 text-small font-semibold transition-colors",
                        active
                          ? "bg-surface text-ink"
                          : "text-ink-on-shell-muted hover:text-ink-on-shell hover:bg-white/10",
                      )}
                    >
                      <Icon size={20} strokeWidth={1.75} aria-hidden />
                      <span className={cn(active ? "inline" : "sr-only lg:not-sr-only")}>{t.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <ThemeToggle />
            {isStaff(actor) ? <AlertsBell count={alertCount} /> : null}
            <div className="hidden text-right sm:block">
              <p className="text-small font-semibold text-ink-on-shell">{actor.name}</p>
              <p className="text-caption text-ink-on-shell-muted capitalize">{ROLE_LABEL[actor.role]}</p>
            </div>
            <span
              aria-hidden
              className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-small font-bold text-ink-on-primary"
            >
              {initials}
            </span>
            <SignOut />
          </div>
        </header>

        <main className="min-h-[70vh] bg-surface px-5 py-8 md:rounded-xl md:px-10 md:py-10">
          {/* Dims only if the next page is slow. No loading.tsx here: React holds a
              placeholder on screen for about 300ms, longer than most pages take. */}
          <div aria-busy={!!clicked} className={cn("transition-opacity", clicked && "opacity-50 delay-150")}>
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function AlertsBell({ count }: { count: number }) {
  const prev = useRef(count);
  const [ring, setRing] = useState(false);
  useEffect(() => {
    if (count > prev.current) {
      setRing(true);
      const t = setTimeout(() => setRing(false), 600);
      prev.current = count;
      return () => clearTimeout(t);
    }
    prev.current = count;
  }, [count]);
  return (
    <Link
      href="/alerts"
      aria-label={`Membership alerts: ${count}`}
      title="Membership alerts"
      className="press relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-ink-on-shell"
    >
      <Bell size={20} strokeWidth={1.75} className={ring ? "bell-ring" : undefined} aria-hidden />
      {count > 0 ? (
        <span
          className={cn(
            "absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-notify px-1 text-caption font-bold text-ink-on-shell tabular",
            ring && "badge-pop",
          )}
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setDark(!dark);
  };
  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="press flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-ink-on-shell"
    >
      {dark ? <Sun size={20} strokeWidth={1.75} /> : <Moon size={20} strokeWidth={1.75} />}
    </button>
  );
}

function SignOut() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      }}
      aria-label="Sign out"
      title="Sign out"
      className="press flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-ink-on-shell"
    >
      <LogOut size={20} strokeWidth={1.75} />
    </button>
  );
}
