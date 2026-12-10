"use client";
import Link from "next/link";
import { useState } from "react";
import { RemindButton } from "@/components/staff/RemindButton";
import { caseLabel } from "@/domain/cases/rules";
import { kampalaToday, passStatus } from "@/domain/status/rules";
import type { StudentRow } from "@/server/students/workspace";
import { StatusTag } from "@/components/status/StatusTag";

const date = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** The triage list with selection for reminders (FR-25, FR-29). Table on wide screens, cards on phones. */
export function QueueTable({ rows, canAct }: { rows: StudentRow[]; canAct: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const today = kampalaToday();
  const all = rows.length > 0 && rows.every((r) => picked.includes(r.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  if (!rows.length) return <p className="mt-4 rounded-xl border border-line p-5 text-ink-2">Try a wider filter, or clear the search.</p>;

  const passCell = (r: StudentRow) =>
    r.expiry ? (
      <>
        {date(r.expiry)}
        {!r.passVerified && <span className="tag tag-grey ml-2 align-middle">Not verified</span>}
      </>
    ) : (
      <span className="text-muted">Not recorded</span>
    );

  return (
    <>
      {canAct && (
        <div className="sticky top-14 z-10 mt-3 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-2 md:top-0">
          <p className="text-sm text-ink-2">{picked.length ? `${picked.length} selected` : "Select students to remind them"}</p>
          <div className="flex items-center gap-2">
            {picked.length > 0 && (
              <button type="button" onClick={() => setPicked([])} className="h-10 rounded-lg px-3 text-sm font-medium text-navy hover:bg-navy-50">
                Clear
              </button>
            )}
            {picked.length > 0 && <RemindButton key={picked.join()} ids={picked} />}
          </div>
        </div>
      )}

      <div className="mt-3 hidden overflow-x-auto rounded-xl border border-line md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-navy-50 text-muted">
            <tr>
              {canAct && (
                <th scope="col" className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select every student on this page"
                    checked={all}
                    onChange={() => setPicked(all ? [] : rows.map((r) => r.id))}
                    className="size-4 accent-navy"
                  />
                </th>
              )}
              <th scope="col" className="px-4 py-3 font-medium">Student</th>
              <th scope="col" className="px-4 py-3 font-medium">Nationality</th>
              <th scope="col" className="px-4 py-3 font-medium">Pass ends</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 font-medium">Renewal</th>
              <th scope="col" className="px-4 py-3 font-medium">Photos</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-b-0 hover:bg-navy-50/60">
                {canAct && (
                  <td className="px-4 py-3">
                    <input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-navy" />
                  </td>
                )}
                <td className="px-4 py-3">
                  <Link href={`/staff/students/${r.id}`} className="font-medium text-ink hover:underline hover:underline-offset-4">
                    {r.name}
                  </Link>
                  <span className="block text-muted">{r.number}</span>
                </td>
                <td className="px-4 py-3 text-ink-2">
                  {r.country}
                  {r.feeExempt && <span className="block text-muted">No pass fee</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink">{passCell(r)}</td>
                <td className="px-4 py-3">
                  <StatusTag status={passStatus(r.expiry, today)} />
                </td>
                <td className="px-4 py-3 text-ink-2">{caseLabel(r.caseStatus)}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink-2">
                  {r.approved} of {r.required}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label="Students" className="mt-3 overflow-hidden rounded-xl border border-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex gap-3 border-b border-line p-4 last:border-b-0">
            {canAct && <input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} className="mt-1 size-5 shrink-0 accent-navy" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                <Link href={`/staff/students/${r.id}`} className="font-medium text-ink underline-offset-4 hover:underline">
                  {r.name}
                </Link>
                <StatusTag status={passStatus(r.expiry, today)} />
              </div>
              <p className="text-sm text-ink-2">
                {r.country}, {r.number}
              </p>
              <p className="mt-1 text-sm text-ink-2">
                Pass ends {passCell(r)}. {caseLabel(r.caseStatus)}, {r.approved} of {r.required} photos approved.
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
