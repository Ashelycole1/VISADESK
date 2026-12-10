"use client";
import { useActionState } from "react";
import { addPersonAction, type AddPersonState } from "../actions";

const ROLES = [
  ["officer", "Officer: reviews documents and passes"],
  ["admin", "Admin: everything, including people and settings"],
  ["auditor", "Auditor: read-only reports and audit log"],
] as const;

const field = "mt-1.5 h-11 w-full rounded-lg border border-line-2 bg-white px-3 text-ink";

export function AddPerson() {
  const [state, action, pending] = useActionState<AddPersonState, FormData>(addPersonAction, null);
  return (
    <section aria-labelledby="add-h" className="rounded-xl border border-line p-5">
      <h2 id="add-h" className="font-display text-base text-ink">
        Add a person
      </h2>
      <p className="mt-1 text-sm text-muted">They sign in with their Cavendish email and land in the staff workspace.</p>
      <form action={action} key={state?.added ?? "form"} className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr] xl:grid-cols-[1fr_1fr_1.4fr_auto] xl:items-end">
        <div>
          <label htmlFor="add-name" className="block text-sm font-medium text-ink">
            Full name
          </label>
          <input id="add-name" name="name" required autoComplete="off" className={field} />
        </div>
        <div>
          <label htmlFor="add-email" className="block text-sm font-medium text-ink">
            Cavendish email
          </label>
          <input id="add-email" name="email" type="email" required autoComplete="off" placeholder="name@cavendish.ac.ug" className={field} />
        </div>
        <div>
          <label htmlFor="add-role" className="block text-sm font-medium text-ink">
            Role
          </label>
          <select id="add-role" name="role" defaultValue="officer" className={field}>
            {ROLES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={pending} className="h-11 rounded-lg bg-navy px-5 font-medium text-white hover:bg-navy-hover disabled:opacity-60">
          {pending ? "Adding…" : "Add person"}
        </button>
      </form>
      <p role="status" className="mt-3 text-sm">
        {state?.error && <span className="text-red">{state.error}</span>}
        {state?.added && <span className="text-green">Added {state.added}. They can sign in now.</span>}
      </p>
    </section>
  );
}
