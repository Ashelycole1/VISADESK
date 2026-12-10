"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, LifeBuoy, MessageSquare, Upload } from "lucide-react";

const TABS = [
  { href: "/student", label: "Home", icon: House },
  { href: "/student/documents", label: "Documents", icon: Upload },
  { href: "/student/messages", label: "Messages", icon: MessageSquare },
  { href: "/student/help", label: "Help", icon: LifeBuoy },
];

/** The student's bottom tab bar on phones. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Student"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-1.5 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto grid max-w-xl grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const current = href === "/student" ? pathname === "/student" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] ${
                current ? "font-medium text-navy" : "text-muted"
              }`}
            >
              <Icon aria-hidden="true" className="size-[22px]" strokeWidth={current ? 2.2 : 1.75} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
