import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { RemindButton } from "@/components/staff/RemindButton";
import { kampalaToday } from "@/domain/status/rules";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { expiriesInMonth } from "@/server/students/workspace";

export const metadata = { title: "Expiry calendar" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
const shift = (m: string, by: number) => {
  const d = new Date(`${m}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
};
const DOT: Record<string, string> = { expired: "bg-red", urgent: "bg-amber-dot", watch: "bg-amber-dot", valid: "bg-green", no_record: "bg-grey" };

async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const today = kampalaToday();
  const asked = (await searchParams).month;
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const days = await expiriesInMonth(exec, month);
  const byDate = new Map(days.map((d) => [d.date, d.students]));
  const total = days.reduce((n, d) => n + d.students.length, 0);

  const first = new Date(`${month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const ids = days.flatMap((d) => d.students.map((s) => s.id));
  const canAct = user.role !== "auditor";

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={`/staff/calendar?month=${shift(month, -1)}`} aria-label="Previous month" className="grid size-10 place-items-center rounded-lg hover:bg-navy-50">
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Link>
          <h2 className="min-w-40 text-center font-display text-lg text-ink">{monthName(month)}</h2>
          <Link href={`/staff/calendar?month=${shift(month, 1)}`} aria-label="Next month" className="grid size-10 place-items-center rounded-lg hover:bg-navy-50">
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
          {month !== today.slice(0, 7) && (
            <Link href="/staff/calendar" className="ml-1 rounded-lg px-3 py-2 text-sm font-medium text-navy hover:bg-navy-50">
              This month
            </Link>
          )}
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ink-2" role="status">
            {total ? `${total} ${total === 1 ? "pass ends" : "passes end"} this month.` : "No passes end this month."}
          </p>
          {canAct && total > 0 && <RemindButton ids={ids} />}
        </div>
      </div>

      <div className="mt-4 hidden overflow-hidden rounded-xl border border-line md:block">
        <div className="grid grid-cols-7 border-b border-line bg-navy-50 text-sm text-muted">
          {WEEKDAYS.map((w) => (
            <div key={w} className="px-3 py-2">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date, i) => {
            const list = date ? (byDate.get(date) ?? []) : [];
            return (
              <div key={date ?? `lead-${i}`} className={`min-h-28 min-w-0 border-b border-r border-line p-2 text-sm [&:nth-child(7n)]:border-r-0 ${date ? "" : "bg-navy-50/50"}`}>
                {date && (
                  <>
                    <span className={`inline-grid size-7 place-items-center rounded-full tabular-nums ${date === today ? "bg-navy font-medium text-white" : "text-ink-2"}`}>{Number(date.slice(8))}</span>
                    <ul className="mt-1 grid gap-1">
                      {list.slice(0, 3).map((s) => (
                        <li key={s.id} className="flex min-w-0 items-center gap-1.5">
                          <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${DOT[s.validity]}`} />
                          <Link href={`/staff/students/${s.id}`} title={s.name} className="min-w-0 truncate text-ink hover:underline hover:underline-offset-4">
                            {s.name}
                          </Link>
                        </li>
                      ))}
                      {list.length > 3 && <li className="text-muted">and {list.length - 3} more</li>}
                    </ul>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <ol aria-label="Passes ending this month" className="mt-4 grid gap-3 md:hidden">
        {days.map((d) => (
          <li key={d.date} className="rounded-xl border border-line p-4">
            <p className="font-medium text-ink">{new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d.date}T00:00:00Z`))}</p>
            <ul className="mt-2 grid gap-1.5 text-sm">
              {d.students.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${DOT[s.validity]}`} />
                  <Link href={`/staff/students/${s.id}`} className="text-ink underline-offset-4 hover:underline">
                    {s.name}
                  </Link>
                  <span className="text-muted">{s.country}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </>
  );
}

export default function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Expiry calendar</h1>
      <p className="mt-1 max-w-[65ch] text-ink-2">Every pass that ends, by day. Open a student, or remind everyone ending this month in one step.</p>
      <Suspense fallback={<p className="mt-4 text-muted">Loading the calendar</p>}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}
