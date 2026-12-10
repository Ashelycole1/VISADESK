import { Suspense } from "react";
import { readSettings } from "@/server/admin/settings";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";

export const metadata = { title: "Settings" };

const list = (items: unknown) => {
  const a = Array.isArray(items) ? items.map(String) : [];
  return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
};

async function Values() {
  await requireRole("admin");
  const { values: v, feeExempt } = await readSettings(exec);
  const rows: [string, string, React.ReactNode][] = [
    ["Fees and penalties", "Pass fee", `USD ${v.fee_usd} for 3, 6 or 12 months`],
    ["Fees and penalties", "Overstay penalty", `USD ${v.penalty_usd_per_day} per day late`],
    ["Fees and penalties", "No fee for", list(feeExempt)],
    ["Reminders", "Before the end date", `${list((v.reminder_days as number[] | undefined)?.filter((d) => d > 0))} days before, and on the day`],
    ["Reminders", "After the end date", `Every ${v.overdue_every_days} days until renewed`],
    ["Email", "Replies go to", String(v.reply_to)],
    ["Email", "Daily sending limit", `${v.email_daily_cap} emails`],
    ["Access and data", "Who can sign in", `Email addresses at ${list(v.allowed_domains)}, plus staff the admin adds`],
    ["Access and data", "Keep records for", `${v.retention_months} months after a student leaves`],
  ];
  const groups = [...new Set(rows.map((r) => r[0]))];
  return (
    <div className="grid gap-6">
      {groups.map((g) => (
        <section key={g} aria-labelledby={`g-${g}`} className="rounded-xl border border-line">
          <h2 id={`g-${g}`} className="border-b border-line bg-navy-50 px-4 py-3 font-display text-base text-ink">
            {g}
          </h2>
          <dl>
            {rows
              .filter((r) => r[0] === g)
              .map(([, term, value]) => (
                <div key={term} className="grid gap-1 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[14rem_1fr] sm:gap-6">
                  <dt className="text-sm text-muted">{term}</dt>
                  <dd className="text-sm text-ink">{value}</dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Settings</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        The rules Visa Desk works by. Editing them here comes in a later update; until then, ask the developer to change a value.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted">Loading settings…</p>}>
          <Values />
        </Suspense>
      </div>
    </>
  );
}
