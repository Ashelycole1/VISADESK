import { Suspense } from "react";
import { describeAudit } from "@/domain/audit-words";
import { listAudit } from "@/server/audit/audit";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";

export const metadata = { title: "Audit log" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Kampala",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

async function Entries() {
  await requireRole("officer", "admin", "auditor");
  const entries = await listAudit(exec);
  if (entries.length === 0) return <p className="rounded-xl border border-line p-5 text-ink-2">Nothing has been recorded yet.</p>;
  return (
    <ol className="rounded-xl border border-line">
      {entries.map((e) => (
        <li key={e.id} className="grid gap-1 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[11rem_14rem_1fr] sm:gap-4">
          <time dateTime={e.at} className="text-sm text-muted tabular-nums">
            {when(e.at)}
          </time>
          <span className="truncate text-sm font-medium text-ink" title={e.actorEmail ?? undefined}>
            {e.actorName ?? "Visa Desk"}
          </span>
          <span className="text-sm text-ink-2">{describeAudit(e)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Audit log</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        Every sign-in and change, newest first. Entries cannot be edited or deleted, by anyone. Showing the latest 200.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted">Loading the log…</p>}>
          <Entries />
        </Suspense>
      </div>
    </>
  );
}
