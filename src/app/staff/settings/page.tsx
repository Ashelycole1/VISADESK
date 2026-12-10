import { Suspense } from "react";
import { readSettings } from "@/server/admin/settings";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { listCountries } from "@/server/student/profile";
import { EditFeeExempt, EditValue } from "./edit";

export const metadata = { title: "Settings" };

const list = (items: unknown) => {
  const a = Array.isArray(items) ? items.map(String) : [];
  return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
};

type Row = { group: string; term: string; value: React.ReactNode; note?: string };

async function Values() {
  await requireRole("admin");
  const [{ values: v }, countries] = await Promise.all([readSettings(exec), listCountries(exec)]);
  const domains = (v.allowed_domains as string[] | undefined) ?? [];
  const rows: Row[] = [
    {
      group: "Access",
      term: "Who can sign in",
      value: (
        <EditValue
          settingKey="allowed_domains"
          label="Who can sign in"
          value={`Email addresses at ${list(domains)}, plus staff an admin adds`}
          input={domains.join(", ")}
          hint="Email domains, separated by commas. Subdomains such as students.cavendish.ac.ug are included."
        />
      ),
    },
    {
      group: "Fees and penalties",
      term: "No pass fee for",
      value: <EditFeeExempt countries={countries.map((c) => ({ code: c.code, name: c.name }))} chosen={countries.filter((c) => c.feeExempt).map((c) => c.code)} />,
    },
    { group: "Fees and penalties", term: "Pass fee", value: `USD ${v.fee_usd} for 3, 6 or 12 months`, note: "Set by the Directorate of Immigration." },
    { group: "Fees and penalties", term: "Overstay penalty", value: `USD ${v.penalty_usd_per_day} per day late`, note: "Set by the Directorate of Immigration." },
    {
      group: "Email",
      term: "Replies go to",
      value: <EditValue settingKey="reply_to" label="Replies go to" value={String(v.reply_to)} input={String(v.reply_to)} hint="When a student replies to a Visa Updates email, it reaches this address." />,
    },
    {
      group: "Email",
      term: "Daily sending limit",
      value: (
        <EditValue
          settingKey="email_daily_cap"
          label="Daily sending limit"
          value={`${v.email_daily_cap} emails a day`}
          input={String(v.email_daily_cap)}
          hint="Sign-in codes are never held back. Other emails wait for the next day once the limit is reached."
        />
      ),
    },
    {
      group: "Automatic reminders",
      term: "Before the end date",
      value: `${list((v.reminder_days as number[] | undefined)?.filter((d) => d > 0))} days before, and on the day`,
      note: "Used once automatic reminders are switched on. Until then, send reminders from the triage queue.",
    },
    { group: "Automatic reminders", term: "After the end date", value: `Every ${v.overdue_every_days} days until renewed`, note: "Used once automatic reminders are switched on." },
    { group: "Records", term: "Keep records for", value: `${v.retention_months} months after a student leaves`, note: "Used once automatic clean-up is switched on." },
  ];
  const groups = [...new Set(rows.map((r) => r.group))];
  return (
    <div className="grid gap-6">
      {groups.map((g) => (
        <section key={g} aria-labelledby={`g-${g}`} className="rounded-xl border border-line">
          <h2 id={`g-${g}`} className="border-b border-line bg-navy-50 px-4 py-3 font-display text-base text-ink">
            {g}
          </h2>
          <dl>
            {rows
              .filter((r) => r.group === g)
              .map((r) => (
                <div key={r.term} className="grid gap-1 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-sm text-muted sm:pt-2">{r.term}</dt>
                  <dd className="min-w-0 text-sm text-ink sm:min-h-9 sm:pt-2 [&:has(button)]:pt-0">
                    {r.value}
                    {r.note && <p className="mt-0.5 text-xs text-muted">{r.note}</p>}
                  </dd>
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
      <p className="mt-2 max-w-[65ch] text-ink-2">The rules Visa Desk works by. Every change is recorded in the audit log with who made it.</p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted">Loading settings</p>}>
          <Values />
        </Suspense>
      </div>
    </>
  );
}
