import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import Link from "next/link";
import { Suspense } from "react";
import { PeopleTabs } from "@/components/staff/PeopleTabs";
import { listAccounts, type Account } from "@/server/admin/staff";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { setActiveAction } from "../../actions";

export const metadata = { title: "Everyone registered" };

type Search = { q?: string; kind?: string; page?: string };
const ROLE = { student: "Student", officer: "Officer", admin: "Admin", auditor: "Auditor" } as const;
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Kampala" }).format(new Date(iso));
const PAGE = 50;

function Facts({ a }: { a: Account }) {
  if (a.role !== "student") return <span className="text-ink-2">{ROLE[a.role]}</span>;
  if (!a.hasProfile) return <span className="tag tag-amber">No profile yet</span>;
  return (
    <span className="grid gap-0.5">
      <span className="text-ink-2">{a.studentNumber}</span>
      {a.verification !== "verified" && <span className="tag tag-grey w-fit">Number not confirmed</span>}
    </span>
  );
}

const cls = "h-9 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink hover:bg-navy-50";

function Switch({ a, self }: { a: Account; self: boolean }) {
  if (self) return null;
  return (
    <form action={setActiveAction}>
      <input type="hidden" name="userId" value={a.id} />
      <input type="hidden" name="active" value={String(!a.isActive)} />
      {a.isActive ? (
        <ConfirmButton
          title={`Switch off ${a.name}?`}
          body="They cannot sign in until an admin switches them back on. Their records are kept."
          confirmLabel="Switch off"
          className={cls}
        >
          Switch off
        </ConfirmButton>
      ) : (
        <button type="submit" className={cls}>
          Switch on
        </button>
      )}
    </form>
  );
}

async function Everyone({ searchParams }: { searchParams: Promise<Search> }) {
  const admin = await requireRole("admin");
  const sp = await searchParams;
  const kind = sp.kind === "students" || sp.kind === "staff" ? sp.kind : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await listAccounts(exec, { q: sp.q, kind, page, pageSize: PAGE });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (over: Search) => `/staff/admin/people/everyone?${new URLSearchParams(Object.entries({ ...sp, ...over }).filter(([, v]) => v) as [string, string][])}`;
  const field = "h-10 w-full min-w-0 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink";

  return (
    <>
      <form method="get" className="mt-5 grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="grid gap-1 text-sm text-muted">
          Search
          <input name="q" defaultValue={sp.q} placeholder="Name, email or student number" className={field} />
        </label>
        <label className="grid gap-1 text-sm text-muted">
          Show
          <select name="kind" defaultValue={kind ?? ""} className={field}>
            <option value="">Everyone</option>
            <option value="students">Students</option>
            <option value="staff">Staff</option>
          </select>
        </label>
        <button type="submit" className="h-10 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover">
          Show people
        </button>
      </form>

      <p role="status" className="mt-4 text-sm text-ink-2">
        {total === 0 ? "Nobody matches." : `${total.toLocaleString("en-UG")} ${total === 1 ? "account" : "accounts"}, newest first.`}
      </p>

      {rows.length > 0 && (
        <>
          <ul aria-label="Accounts" className="mt-3 overflow-hidden rounded-xl border border-line md:hidden">
            {rows.map((a) => (
              <li key={a.id} className="grid gap-2 border-b border-line p-4 last:border-b-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    {a.studentId ? (
                      <Link href={`/staff/students/${a.studentId}`} className="font-medium text-ink underline-offset-4 hover:underline">
                        {a.studentName ?? a.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">{a.name}</span>
                    )}
                    <span className="block truncate text-sm text-muted">{a.email}</span>
                  </div>
                  {!a.isActive && <span className="tag tag-grey">Switched off</span>}
                </div>
                <div className="text-sm">
                  <Facts a={a} />
                </div>
                <p className="text-sm text-muted">
                  Joined {day(a.createdAt)}. {a.lastSignIn ? `Last signed in ${day(a.lastSignIn)}.` : "Has not signed in."}
                </p>
                <Switch a={a} self={a.id === admin.id} />
              </li>
            ))}
          </ul>

          <div className="mt-3 hidden overflow-x-auto rounded-xl border border-line md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Everyone registered</caption>
              <thead className="bg-navy-50 text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Person</th>
                  <th scope="col" className="px-4 py-3 font-medium">Role</th>
                  <th scope="col" className="px-4 py-3 font-medium">Student record</th>
                  <th scope="col" className="px-4 py-3 font-medium">Joined</th>
                  <th scope="col" className="px-4 py-3 font-medium">Last signed in</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Access</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      {a.studentId ? (
                        <Link href={`/staff/students/${a.studentId}`} className="font-medium text-ink hover:underline hover:underline-offset-4">
                          {a.studentName ?? a.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{a.name}</span>
                      )}
                      {a.id === admin.id && <span className="text-muted"> (you)</span>}
                      <span className="block text-muted">{a.email}</span>
                    </td>
                    <td className="px-4 py-3 text-ink-2">{ROLE[a.role]}</td>
                    <td className="px-4 py-3">{a.role === "student" ? <Facts a={a} /> : <span className="text-muted">Staff</span>}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-2">{day(a.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-2">{a.lastSignIn ? day(a.lastSignIn) : <span className="text-muted">Never</span>}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        {!a.isActive && <span className="tag tag-grey">Switched off</span>}
                        <Switch a={a} self={a.id === admin.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={link({ page: String(page - 1) })} className="rounded-lg px-3 py-2 font-medium text-navy hover:bg-navy-50">
              Previous page
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={link({ page: String(page + 1) })} className="rounded-lg px-3 py-2 font-medium text-navy hover:bg-navy-50">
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
      <h1 className="font-display text-[26px] leading-8 text-ink">People and roles</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        Every account in Visa Desk, students and staff. Switching an account off stops that person signing in; their records stay.
      </p>
      <PeopleTabs current="everyone" />
      <Suspense fallback={<p className="mt-4 text-muted">Loading people</p>}>
        <Everyone searchParams={searchParams} />
      </Suspense>
    </>
  );
}
