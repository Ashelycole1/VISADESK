import { Suspense } from "react";
import { signInProblems, type SignInProblem } from "@/server/admin/staff";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { confirmStudentAction, setActiveAction } from "../actions";

export const metadata = { title: "Sign-in problems" };

const WORDING: Record<SignInProblem["reason"], string> = {
  domain: "Used a personal email, not a Cavendish one",
  inactive: "Account is switched off",
  awaiting_verification: "Waiting for the office to confirm their student number",
};

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
const button = "h-9 rounded-lg bg-navy px-3 text-sm font-medium text-white hover:bg-navy-hover";

async function Problems() {
  await requireRole("admin");
  const problems = await signInProblems(exec);
  if (problems.length === 0) {
    return <p className="rounded-xl border border-line p-5 text-ink-2">No sign-in problems in the last 14 days, and no students waiting.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[680px] text-sm">
        <caption className="sr-only">Sign-in problems</caption>
        <thead className="bg-navy-50 text-left text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Email</th>
            <th scope="col" className="px-4 py-3 font-medium">What happened</th>
            <th scope="col" className="px-4 py-3 font-medium">Last time</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {problems.map((p) => (
            <tr key={`${p.email}-${p.reason}`} className="border-t border-line">
              <td className="px-4 py-3 font-medium text-ink">{p.email}</td>
              <td className="px-4 py-3 text-ink-2">
                {WORDING[p.reason]}
                {p.count > 1 && <span className="text-muted"> ({p.count} times)</span>}
              </td>
              <td className="px-4 py-3 text-muted tabular-nums">{when(p.at)}</td>
              <td className="px-4 py-3 text-right">
                {p.reason === "awaiting_verification" && p.studentId && (
                  <form action={confirmStudentAction}>
                    <input type="hidden" name="studentId" value={p.studentId} />
                    <button type="submit" className={button}>
                      Confirm student
                    </button>
                  </form>
                )}
                {p.reason === "inactive" && p.userId && (
                  <form action={setActiveAction}>
                    <input type="hidden" name="userId" value={p.userId} />
                    <input type="hidden" name="active" value="true" />
                    <button type="submit" className={button}>
                      Switch on
                    </button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[26px] leading-8 text-ink">Sign-in problems</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        People who could not get in during the last 14 days, and students waiting for the office to confirm them.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Problems />
        </Suspense>
      </div>
    </>
  );
}
