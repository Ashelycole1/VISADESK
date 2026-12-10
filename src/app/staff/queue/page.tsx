import Link from "next/link";
import { Suspense } from "react";
import { CASE_STATUSES, caseLabel, RUNWAY_GROUPS } from "@/domain/cases/rules";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { listCountries } from "@/server/student/profile";
import { listStudents, type StudentFilters } from "@/server/students/workspace";
import { QueueTable } from "./queue-table";

export const metadata = { title: "Triage queue" };

type Search = Record<string, string | undefined>;

function filtersFrom(sp: Search): StudentFilters {
  return {
    q: sp.q,
    group: RUNWAY_GROUPS.some((g) => g.key === sp.group) ? sp.group : undefined,
    caseStatus: (CASE_STATUSES as readonly string[]).includes(sp.case ?? "") ? sp.case : undefined,
    nationality: sp.nat || undefined,
    feeExempt: sp.exempt === "1",
    docsIncomplete: sp.docs === "1",
    sort: sp.sort === "name" || sp.sort === "nationality" ? sp.sort : "days",
    desc: sp.dir === "desc",
    page: Number(sp.page) || 1,
    pageSize: 25,
  };
}

async function Queue({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const sp = await searchParams;
  const f = filtersFrom(sp);
  const [{ rows, total }, countries] = await Promise.all([listStudents(exec, f), listCountries(exec)]);
  const pages = Math.max(1, Math.ceil(total / 25));
  const link = (over: Search) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...over }).filter(([, v]) => v) as [string, string][]);
    return `/staff/queue?${next.toString()}`;
  };
  const filtered = Boolean(f.q || f.group || f.caseStatus || f.nationality || f.feeExempt || f.docsIncomplete);
  const field = "h-10 w-full min-w-0 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink";

  return (
    <>
      <form method="get" action="/staff/queue" className="mt-5 grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <label className="grid gap-1 text-sm text-muted">
          Search
          <input name="q" defaultValue={sp.q} placeholder="Name, student number, email or country" className={field} />
        </label>
        <label className="grid gap-1 text-sm text-muted">
          Pass ends
          <select name="group" defaultValue={f.group ?? ""} className={field}>
            <option value="">Any time</option>
            {RUNWAY_GROUPS.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-muted">
          Renewal
          <select name="case" defaultValue={f.caseStatus ?? ""} className={field}>
            <option value="">Any stage</option>
            {CASE_STATUSES.filter((c) => c !== "renewed" && c !== "closed").map((c) => (
              <option key={c} value={c}>
                {caseLabel(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-muted">
          Nationality
          <select name="nat" defaultValue={f.nationality ?? ""} className={field}>
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink sm:col-span-2 lg:col-span-4">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="exempt" value="1" defaultChecked={f.feeExempt} className="size-4 accent-navy" />
            No pass fee (East African Community)
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="docs" value="1" defaultChecked={f.docsIncomplete} className="size-4 accent-navy" />
            Photos not all approved
          </label>
          <input type="hidden" name="sort" value={sp.sort ?? ""} />
          <span className="ml-auto flex gap-2">
            {filtered && (
              <Link href="/staff/queue" className="inline-flex h-10 items-center rounded-lg px-3 font-medium text-navy hover:bg-navy-50">
                Clear
              </Link>
            )}
            <button type="submit" className="h-10 rounded-lg bg-navy px-4 font-medium text-white hover:bg-navy-hover">
              Show students
            </button>
          </span>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2" role="status">
          {total === 0 ? "No students match." : `${total.toLocaleString("en-UG")} ${total === 1 ? "student" : "students"}${filtered ? " match" : ""}, sorted by ${f.sort === "name" ? "name" : f.sort === "nationality" ? "nationality" : "days left"}.`}
        </p>
        <nav aria-label="Sort" className="flex gap-1 text-sm">
          {(["days", "name", "nationality"] as const).map((s) => (
            <Link
              key={s}
              href={link({ sort: s === "days" ? undefined : s, dir: undefined, page: undefined })}
              aria-current={f.sort === s ? "true" : undefined}
              className="rounded-lg px-3 py-2 text-ink-2 hover:bg-navy-50 aria-[current]:bg-navy-100 aria-[current]:font-medium aria-[current]:text-navy"
            >
              {s === "days" ? "Days left" : s === "name" ? "Name" : "Nationality"}
            </Link>
          ))}
        </nav>
      </div>

      <QueueTable rows={rows} canAct={user.role !== "auditor"} />

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          {f.page! > 1 ? (
            <Link href={link({ page: String(f.page! - 1) })} className="rounded-lg px-3 py-2 font-medium text-navy hover:bg-navy-50">
              Previous page
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {f.page} of {pages}
          </span>
          {f.page! < pages ? (
            <Link href={link({ page: String(f.page! + 1) })} className="rounded-lg px-3 py-2 font-medium text-navy hover:bg-navy-50">
              Next page
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

export default function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Triage queue</h1>
      <p className="mt-1 max-w-[65ch] text-ink-2">Every international student, the most urgent first. Filter, open a student, or select some and send a reminder.</p>
      <Suspense fallback={<p className="mt-4 text-muted">Loading students</p>}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </>
  );
}
