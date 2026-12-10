import Link from "next/link";
import { Suspense } from "react";
import { firstName } from "@/components/shell/initials";
import { greeting, longDate } from "@/components/shell/greeting";
import { RemindButton } from "@/components/staff/RemindButton";
import { StatusTag } from "@/components/status/StatusTag";
import { caseLabel } from "@/domain/cases/rules";
import { waitingFor } from "@/domain/documents/review";
import { PENALTY_USD_PER_DAY } from "@/domain/policy";
import { kampalaToday, passStatus } from "@/domain/status/rules";
import { mailSettings } from "@/server/admin/settings";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { staffOverview } from "@/server/overview/overview";
import { actionNeededList, overviewData } from "@/server/students/workspace";

const n = (v: number) => v.toLocaleString("en-UG");
const plural = (v: number, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;

async function Overview() {
  const user = await requireRole("officer", "admin", "auditor");
  const canAct = user.role !== "auditor";
  const [o, head, actions] = await Promise.all([mailSettings(exec).then((m) => overviewData(exec, m.cap)), staffOverview(exec), actionNeededList(exec)]);
  const today = kampalaToday();
  const notStarted = actions.filter((a) => a.validity === "urgent" && a.caseStatus === "not_started");
  const endingIn30 = o.runway.d0_30;

  const tiles = [
    {
      label: "Overstaying",
      value: o.overstay.students,
      note: o.overstay.students ? `USD ${n(o.overstay.penaltyUsd)} owed, growing USD ${n(o.overstay.students * PENALTY_USD_PER_DAY)} a day` : "Nobody is overstaying",
      tone: o.overstay.students ? "text-red" : "text-ink",
      href: "/staff/queue?group=expired",
      link: "See who",
    },
    {
      label: "Ending in 30 days",
      value: endingIn30,
      note: endingIn30 ? `${n(o.urgentNoCase)} of them have not started` : "None in the next 30 days",
      tone: endingIn30 ? "text-amber" : "text-ink",
      href: "/staff/queue?group=d0_30",
      link: "See who",
    },
    {
      label: "Photos waiting",
      value: o.photosWaiting,
      note: o.oldestWaitingSince ? `Oldest has waited ${waitingFor(o.oldestWaitingSince, new Date()).replace("Waiting ", "")}` : "Nothing to check",
      tone: "text-ink",
      href: "/staff/review",
      link: "Start checking",
    },
    {
      label: "Ready for immigration",
      value: o.pipeline.ready,
      note: o.pipeline.ready ? "Complete files to take this week" : "No complete files yet",
      tone: "text-ink",
      href: "/staff/queue?case=ready",
      link: "See the files",
    },
  ];

  const todo: { title: string; detail: string; action: React.ReactNode }[] = [];
  if (o.overstay.students) {
    todo.push({
      title: `Follow up ${plural(o.overstay.students, "overstaying student")}`,
      detail: `USD ${n(o.overstay.penaltyUsd)} in penalties so far.${o.overstay.longest ? ` Longest: ${o.overstay.longest.name}, ${plural(o.overstay.longest.days, "day")}.` : ""}`,
      action: <ActionLink href="/staff/queue?group=expired">Review the {n(o.overstay.students)}</ActionLink>,
    });
  }
  if (notStarted.length) {
    todo.push({
      title: `Remind ${plural(notStarted.length, "student")} who have not started their renewal`,
      detail: "Their passes end within 30 days. One email each, sent from Visa Updates.",
      action: canAct ? <RemindButton ids={notStarted.map((a) => a.id)} /> : <ActionLink href="/staff/queue?group=d0_30&case=not_started">See who</ActionLink>,
    });
  }
  if (o.photosWaiting) {
    todo.push({
      title: `Check ${plural(o.photosWaiting, "photo")} from students`,
      detail: "Approve them or send them back with a reason. Students are emailed straight away.",
      action: <ActionLink href="/staff/review">Start checking</ActionLink>,
    });
  }
  if (o.pipeline.ready) {
    todo.push({
      title: `Take ${plural(o.pipeline.ready, "complete file")} to immigration`,
      detail: "Every photo is approved. Record the day you hand each one in.",
      action: <ActionLink href="/staff/queue?case=ready">See the files</ActionLink>,
    });
  }

  const summary =
    head.students === 0
      ? "No students are on record yet. Students appear here once they sign in and fill in their profile."
      : `${plural(o.overstay.students, "student is", "students are")} overstaying and ${plural(endingIn30, "pass ends", "passes end")} in the next 30 days. ${
          todo.length ? `${todo.length === 1 ? "One thing needs" : `${["", "", "Two", "Three", "Four"][todo.length]} things need`} you today.` : "Nothing needs you today."
        }`;

  const stages = ["not_started", "documents_pending", "under_review", "ready", "submitted"] as const;

  return (
    <>
      <time className="text-sm text-muted">{longDate()}</time>
      <h1 className="mt-1 font-display text-[30px] leading-9 tracking-[-0.01em] text-ink">
        {greeting()}, {firstName(user.name)}
      </h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">{summary}</p>

      <section aria-labelledby="urgent-h" className="mt-8">
        <h2 id="urgent-h" className="font-display text-lg text-ink">
          Urgent right now
        </h2>
        <div className="mt-3 grid overflow-hidden rounded-xl border border-line sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((t) => (
            <Link key={t.label} href={t.href} className="group border-line p-5 not-last:border-b hover:bg-navy-50 sm:[&:nth-child(odd)]:border-r xl:border-b-0 xl:not-last:border-r">
              <span className="block text-sm text-muted">{t.label}</span>
              <span className={`mt-1 block font-display text-[34px] leading-[42px] tabular-nums ${t.tone}`}>{n(t.value)}</span>
              <span className="block text-sm text-ink-2">{t.note}</span>
              <span className="mt-2 block text-sm font-medium text-navy group-hover:underline group-hover:underline-offset-4">{t.link}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="todo-h" className="mt-8 overflow-hidden rounded-xl border border-line">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="todo-h" className="font-display text-lg text-ink">
            Needs you today
          </h2>
          <span className="text-sm text-muted">{todo.length ? plural(todo.length, "task") : "All clear"}</span>
        </div>
        {todo.length ? (
          <ul>
            {todo.map((t) => (
              <li key={t.title} className="flex flex-col gap-3 border-b border-line px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{t.title}</p>
                  <p className="text-sm text-ink-2">{t.detail}</p>
                </div>
                {t.action}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-ink-2">Every pass is on track and every photo is checked.</p>
        )}
      </section>

      {actions.length > 0 && (
        <section aria-labelledby="who-h" className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="who-h" className="font-display text-lg text-ink">
              Students who need the office
            </h2>
            <Link href="/staff/queue" className="text-sm font-medium text-navy hover:underline hover:underline-offset-4">
              Open the triage queue
            </Link>
          </div>
          <ul className="mt-3 overflow-hidden rounded-xl border border-line">
            {actions.slice(0, 8).map((a) => (
              <li key={a.id} className="border-b border-line last:border-b-0">
                <Link href={`/staff/students/${a.id}`} className="flex flex-col gap-1.5 px-5 py-3.5 hover:bg-navy-50 sm:flex-row sm:items-center sm:gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{a.name}</span>
                    <span className="block text-sm text-ink-2">{a.reasons.join(". ")}</span>
                  </span>
                  <span className="text-sm text-muted sm:w-28">{a.country}</span>
                  <StatusTag status={passStatus(a.expiry, today)} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="stages-h" className="mt-8">
        <h2 id="stages-h" className="font-display text-lg text-ink">
          Where every renewal stands
        </h2>
        <p className="text-sm text-muted">Select a stage to see the students.</p>
        <ol className="mt-3 grid overflow-hidden rounded-xl border border-line sm:grid-cols-5">
          {stages.map((s) => (
            <li key={s} className="border-b border-line last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0">
              <Link href={`/staff/queue?case=${s}`} className="block p-4 hover:bg-navy-50">
                <span className="block text-sm text-muted">{caseLabel(s)}</span>
                <span className="mt-0.5 block font-display text-2xl tabular-nums text-ink">{n(o.pipeline[s])}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function ActionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-10 shrink-0 items-center rounded-lg border border-line-2 px-4 text-sm font-medium text-ink hover:bg-navy-50">
      {children}
    </Link>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Loading the overview</p>}>
      <Overview />
    </Suspense>
  );
}
