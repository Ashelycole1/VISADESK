import Link from "next/link";

/** Staff accounts / everyone registered. */
export function PeopleTabs({ current }: { current: "staff" | "everyone" }) {
  const tab = "inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium";
  return (
    <nav aria-label="People" className="mt-5 flex gap-1 border-b border-line pb-2">
      <Link href="/staff/admin/people" aria-current={current === "staff" ? "page" : undefined} className={`${tab} ${current === "staff" ? "bg-navy-100 text-navy" : "text-ink-2 hover:bg-navy-50"}`}>
        Staff
      </Link>
      <Link
        href="/staff/admin/people/everyone"
        aria-current={current === "everyone" ? "page" : undefined}
        className={`${tab} ${current === "everyone" ? "bg-navy-100 text-navy" : "text-ink-2 hover:bg-navy-50"}`}
      >
        Everyone registered
      </Link>
    </nav>
  );
}
