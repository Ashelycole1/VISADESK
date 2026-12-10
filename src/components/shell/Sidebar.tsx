"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  CalendarDays,
  FileText,
  History,
  House,
  Image as ImageIcon,
  Inbox,
  LogOut,
  PanelLeft,
  Settings,
  ShieldAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AppUser } from "@/server/auth/resolve";
import { initials } from "./initials";

type Item = { href: string; label: string; icon: LucideIcon; count?: number };

const ROLE_NAME = { officer: "Officer", admin: "Administrator", auditor: "Auditor", student: "Student" } as const;
const STORAGE_KEY = "vd-side";
const CHANGE = "vd-side-change";

// The collapsed state lives in localStorage; this store lets every render read it without an effect.
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
};
const readCollapsed = () => localStorage.getItem(STORAGE_KEY) === "1";

/** Staff navigation: navy rail that collapses to icons. State lives in localStorage; "[" toggles it. */
export function Sidebar({
  user,
  counts,
  inDrawer = false,
}: {
  user: AppUser;
  counts: { queue?: number; review?: number };
  /** Inside the phone menu: always expanded, no collapse control. */
  inDrawer?: boolean;
}) {
  const pathname = usePathname();
  const stored = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const collapsed = !inDrawer && stored;

  const toggle = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, readCollapsed() ? "0" : "1");
    window.dispatchEvent(new Event(CHANGE));
  }, []);

  useEffect(() => {
    if (inDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, inDrawer]);

  const work: Item[] = [
    { href: "/staff", label: "Overview", icon: House },
    { href: "/staff/queue", label: "Triage queue", icon: Inbox, count: counts.queue },
    { href: "/staff/review", label: "Review photos", icon: ImageIcon, count: counts.review },
    { href: "/staff/calendar", label: "Expiry calendar", icon: CalendarDays },
    { href: "/staff/reports", label: "Reports", icon: FileText },
  ];
  const office: Item[] = [
    ...(user.role === "admin"
      ? [
          { href: "/staff/admin/people", label: "People and roles", icon: Users },
          { href: "/staff/admin/sign-in-problems", label: "Sign-in problems", icon: ShieldAlert },
          { href: "/staff/settings", label: "Settings", icon: Settings },
        ]
      : []),
    { href: "/staff/audit", label: "Audit log", icon: History },
  ];

  const link = (item: Item) => {
    const current = item.href === "/staff" ? pathname === "/staff" : pathname.startsWith(item.href);
    const name = item.count ? `${item.label}, ${item.count} waiting` : item.label;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-label={name}
        aria-current={current ? "page" : undefined}
        title={collapsed ? name : undefined}
        className={`relative flex h-10 items-center gap-3 rounded-lg text-sm transition-colors ${
          collapsed ? "justify-center px-0" : "px-2.5"
        } ${current ? "bg-white font-medium text-navy" : "text-silver-pale hover:bg-white/[.07] hover:text-white"}`}
      >
        <Icon aria-hidden="true" className="size-[18px] shrink-0" strokeWidth={1.75} />
        {!collapsed && <span>{item.label}</span>}
        {item.count ? (
          <b
            aria-hidden="true"
            className={
              collapsed
                ? "absolute top-0.5 right-1 grid h-4 min-w-[18px] place-items-center rounded-full bg-red px-1 text-[10px] font-medium text-white"
                : `ml-auto grid h-5 min-w-6 place-items-center rounded-full px-1.5 text-xs font-medium ${
                    current ? "bg-navy text-white" : "bg-white/[.12] text-white"
                  }`
            }
          >
            {item.count}
          </b>
        ) : null}
      </Link>
    );
  };

  return (
    <nav
      id={inDrawer ? "drawer-nav" : "side-nav"}
      aria-label="Main"
      className={`${inDrawer ? "h-full" : "sticky top-0 h-screen"} flex shrink-0 flex-col overflow-y-auto bg-navy px-3.5 pt-5 pb-4 text-silver-pale transition-[width] duration-200 ${
        collapsed ? "w-[72px]" : "w-64"
      }`}
    >
      <div className={`mb-6 flex items-center gap-3 ${collapsed ? "justify-center" : "px-1.5"}`}>
        {collapsed ? (
          <Image loading="eager" src="/brand/cuu-crest.svg" alt="Cavendish University Uganda" width={32} height={32} className="h-8 w-auto" />
        ) : (
          <>
            <Image loading="eager" src="/brand/cuu-logo.svg" alt="Cavendish University Uganda" width={120} height={44} className="h-9 w-auto" />
            <span className="border-l border-white/25 pl-3 font-display text-base whitespace-nowrap text-white">Visa Desk</span>
          </>
        )}
      </div>

      <div className="grid gap-0.5">{work.map(link)}</div>
      <div className="mx-2 my-3 h-px bg-silver/20" />
      <div className="grid gap-0.5">{office.map(link)}</div>

      <div className={`mt-auto flex items-center gap-3 pt-4 ${collapsed ? "flex-col" : "px-1.5"}`}>
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[.12] text-xs font-medium text-white"
        >
          {initials(user.name)}
        </span>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <b className="block truncate text-sm font-medium text-white">{user.name}</b>
            <small className="block text-xs text-silver-pale">{ROLE_NAME[user.role]}</small>
          </div>
        )}
        <a
          href="/sign-out"
          aria-label="Sign out"
          title="Sign out"
          className="grid size-9 place-items-center rounded-lg text-silver-pale hover:bg-white/[.07] hover:text-white"
        >
          <LogOut aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
        </a>
      </div>

      {!inDrawer && (
      <button
        type="button"
        onClick={toggle}
        aria-controls="side-nav"
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand menu" : "Collapse menu"}
        title={`${collapsed ? "Expand" : "Collapse"} menu ( [ )`}
        className={`mt-3 flex h-9 items-center gap-3 rounded-lg text-sm text-silver-pale hover:bg-white/[.07] hover:text-white ${
          collapsed ? "justify-center" : "px-2.5"
        }`}
      >
        <PanelLeft aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
        {!collapsed && <span>Collapse menu</span>}
      </button>
      )}
    </nav>
  );
}
