import Link from "next/link";
import { Suspense } from "react";
import { firstName } from "@/components/shell/initials";
import { greeting, longDate } from "@/components/shell/greeting";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { staffOverview } from "@/server/overview/overview";

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-UG")} ${n === 1 ? one : many}`;

async function Overview() {
  const user = await requireRole("officer", "admin", "auditor");
  const o = await staffOverview(exec);

  const summary =
    o.students === 0
      ? "No students are on record yet. Students appear here once they sign in and fill in their profile."
      : `${plural(o.students, "student")} on record. ${plural(o.expired, "student is", "students are")} overstaying and ${plural(
          o.endingIn30,
          "pass ends",
          "passes end",
        )} in the next 30 days.`;

  const figures = [
    { label: "Overstaying", value: o.expired, note: o.penaltyUsd ? `About USD ${o.penaltyUsd.toLocaleString("en-UG")} in penalties` : "No penalties building up", tone: o.expired ? "text-red" : "text-ink", href: "/staff/queue" },
    { label: "Ending in 30 days", value: o.endingIn30, note: "Renewal should start now", tone: o.endingIn30 ? "text-amber" : "text-ink", href: "/staff/calendar" },
    { label: "No pass recorded", value: o.noPassRecord, note: "Students without a pass on file", tone: "text-ink", href: "/staff/queue" },
    { label: "Awaiting confirmation", value: o.awaitingVerification, note: "Student numbers to confirm", tone: "text-ink", href: user.role === "admin" ? "/staff/admin/sign-in-problems" : "/staff/queue" },
  ];

  return (
    <>
      <time className="text-sm text-muted">{longDate()}</time>
      <h1 className="mt-1 font-display text-[30px] leading-9 tracking-[-0.01em] text-ink">
        {greeting()}, {firstName(user.name)}
      </h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">{summary}</p>

      <section aria-label="Today's numbers" className="mt-8 grid border-y border-line sm:grid-cols-2 xl:grid-cols-4">
        {figures.map((f) => (
          <Link
            key={f.label}
            href={f.href}
            className="group border-line px-1 py-5 not-last:border-b sm:px-5 sm:not-last:border-b-0 sm:[&:nth-child(odd)]:border-r xl:not-last:border-r xl:first:pl-1"
          >
            <span className="block text-sm text-muted">{f.label}</span>
            <span className={`mt-1 block font-display text-[34px] leading-[42px] tabular-nums ${f.tone}`}>{f.value.toLocaleString("en-UG")}</span>
            <span className="block text-sm text-ink-2 group-hover:underline group-hover:underline-offset-4">{f.note}</span>
          </Link>
        ))}
      </section>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Loading the overview…</p>}>
      <Overview />
    </Suspense>
  );
}
