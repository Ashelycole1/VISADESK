"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrentTab, STUDENT_TABS } from "./student-tabs";

/** On desktop the tabs move up into the navy header; phones keep the bottom tab bar. */
export function StudentNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Student" className="ml-8 hidden items-center gap-1 lg:flex">
      {STUDENT_TABS.map(({ href, label, icon: Icon }) => {
        const current = isCurrentTab(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm transition-colors ${
              current ? "bg-white/12 font-medium text-white" : "text-white/75 hover:bg-white/8 hover:text-white"
            }`}
          >
            <Icon aria-hidden="true" className="size-[18px]" strokeWidth={current ? 2.2 : 1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
