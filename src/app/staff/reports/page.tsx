import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { longDate } from "@/components/shell/greeting";
import { REJECT_REASONS } from "@/domain/documents/review";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { EXPORTS, reportData, type ExportKind } from "@/server/reports/reports";

export const metadata = { title: "Reports" };

const n = (v: number) => v.toLocaleString("en-UG");
const reasonLabel = (code: string) => REJECT_REASONS.find((r) => r.code === code)?.label ?? code;

async function Report() {
  await requireRole("officer", "admin", "auditor");
  const r = await reportData(exec);
  const rejectedShare = r.review.decided ? Math.round((r.review.rejected / r.review.decided) * 100) : null;
  const maxReason = Math.max(1, ...r.rejectReasons.map((x) => x.count));
  const card = "rounded-xl border border-line p-5";
  const h2 = "font-display text-lg text-ink";

  const measures = [
    {
      label: "Average review time",
      value: r.review.averageHours == null ? "No photos checked" : `${n(r.review.averageHours)} hours`,
      target: "Under 48 hours",
      met: r.review.averageHours == null ? null : r.review.averageHours < 48,
    },
    {
      label: "Photos sent back for quality",
      value: rejectedShare == null ? "No photos checked" : `${rejectedShare}%`,
      target: "Under 5%",
      met: rejectedShare == null ? null : rejectedShare < 5,
    },
    {
      label: "Students with a pass on record",
      value: r.students ? `${Math.round(((r.students - r.noRecord) / r.students) * 100)}%` : "No students yet",
      target: "100% within one semester",
      met: r.students ? r.noRecord === 0 : null,
    },
    {
      label: "Overstay penalties",
      value: `USD ${n(r.overstaying.penaltyUsd)}`,
      target: "Trending to zero",
      met: r.overstaying.students === 0,
    },
  ];

  return (
    <>
      <p className="mt-1 text-sm text-muted">As of {longDate()}.</p>
      <section aria-labelledby="comp-h" className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className={card}>
          <h2 id="comp-h" className="text-sm text-muted">
            Students with a valid pass
          </h2>
          <p className="mt-1 font-display text-[44px] leading-[52px] tabular-nums text-ink">{r.students ? `${r.validPercent}%` : "None yet"}</p>
          <p className="text-ink-2">
            {n(r.validPass)} of {n(r.students)} international students on record.
          </p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
            <div className="h-full rounded-full bg-navy" style={{ width: `${Math.min(100, r.validPercent)}%` }} />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
            <Figure label="Overstaying" value={n(r.overstaying.students)} tone={r.overstaying.students ? "text-red" : "text-ink"} />
            <Figure label="Days overstayed" value={n(r.overstaying.days)} />
            <Figure label="Penalties building" value={`USD ${n(r.overstaying.penaltyUsd)}`} />
            <Figure label="No pass recorded" value={n(r.noRecord)} />
          </dl>
        </div>

        <div className={card}>
          <h2 className={h2}>Coming up</h2>
          <dl className="mt-3 grid grid-cols-3 gap-4">
            <Figure label="Next 30 days" value={n(r.ending.d30)} tone={r.ending.d30 ? "text-amber" : "text-ink"} />
            <Figure label="Next 60 days" value={n(r.ending.d60)} />
            <Figure label="Next 90 days" value={n(r.ending.d90)} />
          </dl>
          <p className="mt-1 text-sm text-ink-2">Passes ending, counted from today.</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <Figure label="Renewed, last 90 days" value={n(r.renewedLast90)} />
            <Figure label="With Immigration now" value={n(r.withImmigration)} />
          </dl>
        </div>
      </section>

      <section aria-labelledby="goals-h" className={`${card} mt-5`}>
        <h2 id="goals-h" className={h2}>
          Against the targets
        </h2>
        <p className="text-sm text-muted">From the project&apos;s success measures. Photo figures cover the last 30 days.</p>
        <ul className="mt-3 divide-y divide-line">
          {measures.map((m) => (
            <li key={m.label} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_10rem_11rem_7rem] sm:items-center sm:gap-4">
              <span className="text-ink">{m.label}</span>
              <span className="font-medium tabular-nums text-ink">{m.value}</span>
              <span className="text-sm text-muted">Target: {m.target}</span>
              <span>
                {m.met == null ? (
                  <span className="tag tag-grey">Not enough data</span>
                ) : m.met ? (
                  <span className="tag tag-green">On target</span>
                ) : (
                  <span className="tag tag-amber">Off target</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="why-h" className={card}>
          <h2 id="why-h" className={h2}>
            Why photos were sent back
          </h2>
          <p className="text-sm text-muted">
            Last 30 days: {n(r.review.approved)} approved, {n(r.review.rejected)} sent back.
          </p>
          {r.rejectReasons.length ? (
            <ul className="mt-4 grid gap-3">
              {r.rejectReasons.map((x) => (
                <li key={x.reason} className="grid grid-cols-[8.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                  <span className="text-ink">{reasonLabel(x.reason)}</span>
                  <span className="h-2.5 rounded-full bg-navy-100" aria-hidden="true">
                    <span className="block h-full rounded-full bg-navy" style={{ width: `${(x.count / maxReason) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-ink-2">{n(x.count)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-2">No photos were sent back in the last 30 days.</p>
          )}
        </section>

        <section aria-labelledby="nat-h" className={card}>
          <h2 id="nat-h" className={h2}>
            By nationality
          </h2>
          {r.byCountry.length ? (
            <div className="mt-3 max-h-80 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-muted">
                  <tr>
                    <th scope="col" className="py-2 font-medium">Country</th>
                    <th scope="col" className="py-2 text-right font-medium">Students</th>
                    <th scope="col" className="py-2 text-right font-medium">Valid pass</th>
                    <th scope="col" className="py-2 text-right font-medium">Overstaying</th>
                  </tr>
                </thead>
                <tbody>
                  {r.byCountry.map((c) => (
                    <tr key={c.country} className="border-t border-line">
                      <td className="py-2 text-ink">{c.country}</td>
                      <td className="py-2 text-right tabular-nums">{n(c.students)}</td>
                      <td className="py-2 text-right tabular-nums">{n(c.valid)}</td>
                      <td className={`py-2 text-right tabular-nums ${c.expired ? "font-medium text-red" : ""}`}>{n(c.expired)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-2">No students on record yet.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="dl-h" className={`${card} mt-5`}>
        <h2 id="dl-h" className={h2}>
          Download a list
        </h2>
        <p className="text-sm text-muted">Spreadsheet files (CSV). Passport numbers are never included. Each download is recorded in the audit log.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(EXPORTS) as ExportKind[]).map((k) => (
            <li key={k}>
              <Link prefetch={false} href={`/staff/reports/export/${k}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-2 px-4 text-sm font-medium text-ink hover:bg-navy-50">
                <Download aria-hidden="true" className="size-4" />
                {EXPORTS[k]}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Figure({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`mt-0.5 font-display text-2xl tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Reports</h1>
      <p className="mt-1 max-w-[65ch] text-ink-2">
        The figures for the monthly report to university management.
      </p>
      <Suspense fallback={<p className="mt-4 text-muted">Loading the report</p>}>
        <Report />
      </Suspense>
    </>
  );
}
