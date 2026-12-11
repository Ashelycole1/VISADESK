import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import { Suspense } from "react";
import { listStaff, type StaffMember } from "@/server/admin/staff";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { changeRoleAction, setActiveAction } from "../actions";
import { PeopleTabs } from "@/components/staff/PeopleTabs";
import { AddPerson } from "./add-person";

export const metadata = { title: "People and roles" };

const ROLE_NAME = { officer: "Officer", admin: "Admin", auditor: "Auditor" } as const;
const small = "h-9 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink hover:bg-navy-50";

function StatusTagFor({ p }: { p: StaffMember }) {
  return (
    <span className={`tag ${!p.isActive ? "tag-grey" : p.hasSignedIn ? "tag-green" : "tag-amber"}`}>
      {!p.isActive ? "Switched off" : p.hasSignedIn ? "Active" : "Not signed in yet"}
    </span>
  );
}

function MobileRow({ p, self }: { p: StaffMember; self: boolean }) {
  return (
    <li className="grid gap-3 border-b border-line p-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-0 flex-1">
          <span className="block font-medium text-ink">
            {p.name}
            {self && <span className="font-normal text-muted"> (you)</span>}
          </span>
          <span className="block truncate text-sm text-muted">{p.email}</span>
        </div>
        <StatusTagFor p={p} />
      </div>
      {self ? (
        <p className="text-sm text-ink-2">{ROLE_NAME[p.role]}</p>
      ) : (
        <div className="grid gap-2">
          <form action={changeRoleAction} className="flex min-w-0 gap-2">
            <input type="hidden" name="userId" value={p.id} />
            <label className="sr-only" htmlFor={`m-role-${p.id}`}>
              Role for {p.name}
            </label>
            <select id={`m-role-${p.id}`} name="role" defaultValue={p.role} className={`${small} h-11 min-w-0 flex-1`}>
              {Object.entries(ROLE_NAME).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <button type="submit" className={`${small} h-11`}>
              Change role
            </button>
          </form>
          <form action={setActiveAction}>
            <input type="hidden" name="userId" value={p.id} />
            <input type="hidden" name="active" value={String(!p.isActive)} />
            {p.isActive ? (
              <ConfirmButton
                title={`Switch off ${p.name}?`}
                body="They are signed out and cannot sign in until an admin switches them back on. Nothing they did is lost."
                confirmLabel="Switch off"
                className={`${small} h-11 w-full`}
              >
                Switch off
              </ConfirmButton>
            ) : (
              <button type="submit" className={`${small} h-11 w-full`}>
                Switch on
              </button>
            )}
          </form>
        </div>
      )}
    </li>
  );
}

async function People() {
  const admin = await requireRole("admin");
  const staff = await listStaff(exec);
  return (
    <>
      <AddPerson />
      <ul aria-label="Staff accounts" className="mt-8 min-w-0 rounded-xl border border-line md:hidden">
        {staff.map((p) => (
          <MobileRow key={p.id} p={p} self={p.id === admin.id} />
        ))}
      </ul>
      <div className="mt-8 hidden overflow-x-auto rounded-xl border border-line md:block">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Staff accounts</caption>
          <thead className="bg-navy-50 text-left text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Person</th>
              <th scope="col" className="px-4 py-3 font-medium">Role</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((p) => {
              const self = p.id === admin.id;
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-4 py-3">
                    <span className="block font-medium text-ink">
                      {p.name}
                      {self && <span className="font-normal text-muted"> (you)</span>}
                    </span>
                    <span className="block text-muted">{p.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    {self ? (
                      ROLE_NAME[p.role]
                    ) : (
                      <form action={changeRoleAction} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={p.id} />
                        <label className="sr-only" htmlFor={`role-${p.id}`}>
                          Role for {p.name}
                        </label>
                        <select id={`role-${p.id}`} name="role" defaultValue={p.role} className={small}>
                          {Object.entries(ROLE_NAME).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className={small}>
                          Change role
                        </button>
                      </form>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusTagFor p={p} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!self && (
                      <form action={setActiveAction}>
                        <input type="hidden" name="userId" value={p.id} />
                        <input type="hidden" name="active" value={String(!p.isActive)} />
                        {p.isActive ? (
                          <ConfirmButton
                            title={`Switch off ${p.name}?`}
                            body="They are signed out and cannot sign in until an admin switches them back on. Nothing they did is lost."
                            confirmLabel="Switch off"
                            className={small}
                          >
                            Switch off
                          </ConfirmButton>
                        ) : (
                          <button type="submit" className={small}>
                            Switch on
                          </button>
                        )}
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">People and roles</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        Staff accounts for the Dean of Students office. Switching someone off stops them signing in; their history stays in the
        audit log.
      </p>
      <PeopleTabs current="staff" />
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted">Loading people…</p>}>
          <People />
        </Suspense>
      </div>
    </>
  );
}
