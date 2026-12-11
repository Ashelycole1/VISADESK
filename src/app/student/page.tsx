import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert, IdCard, Upload } from "lucide-react";
import { StudentHeader } from "@/components/shell/StudentHeader";
import { STUDENT_PAGE } from "@/components/shell/student-tabs";
import { firstName } from "@/components/shell/initials";
import { PassCountdown } from "@/components/status/PassCountdown";
import { countdown } from "@/domain/status/countdown";
import { kampalaToday } from "@/domain/status/rules";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { passHistory } from "@/server/passes/passes";
import { getProfile } from "@/server/student/profile";
import { PassEntry } from "./pass-entry";

async function Home() {
  const user = await requireRole("student");
  const profile = await getProfile(user.id, exec);
  const current = profile ? ((await passHistory(profile.id, exec)).find((p) => p.current) ?? null) : null;
  const name = firstName(profile?.fullName ?? user.name);

  return (
    <>
      <StudentHeader user={user} title={`Hello, ${name}`} />
      <div className={`${STUDENT_PAGE} mt-5 grid gap-4 lg:mt-8 lg:gap-6`}>
        {!profile ? (
          <section aria-labelledby="start-h" className="rounded-2xl border border-line bg-white p-5 lg:max-w-2xl lg:p-8">
            <h2 id="start-h" className="font-display text-lg text-ink">
              Start with your profile
            </h2>
            <p className="mt-1.5 text-ink-2">
              Tell the office who you are: your nationality, student number and passport. It takes about three minutes, and the
              office uses it to track your pass and remind you before it ends.
            </p>
            <Link
              href="/student/profile"
              className="mt-4 flex h-12 items-center justify-center rounded-xl bg-navy font-medium text-white hover:bg-navy-hover lg:mt-6 lg:inline-flex lg:px-8"
            >
              Fill in my profile
            </Link>
          </section>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
            <div className="grid gap-4 lg:gap-6">
              <PassCountdown
                c={countdown({ expiry: profile.passExpiry, issue: current?.issue, durationMonths: current?.durationMonths }, kampalaToday())}
                expiry={profile.passExpiry}
                verified={Boolean(current?.verified)}
              />
              {(!current?.verified || profile.verification === "pending" || profile.passportWarning) && (
                <section aria-label="About your pass" className="rounded-2xl border border-line bg-white p-5 empty:hidden">
                  <PassEntry current={current ? { expiry: current.expiry, verified: current.verified } : null} />
                  {profile.verification === "pending" && (
                    <p className="mt-3 rounded-lg bg-navy-50 px-3 py-2.5 text-sm text-ink-2 first:mt-0">
                      Waiting for the office to confirm your student number. You can still get your documents ready.
                    </p>
                  )}
                  {profile.passportWarning && (
                    <p className="mt-3 flex gap-2 rounded-lg bg-amber-bg px-3 py-2.5 text-sm text-amber first:mt-0">
                      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      Your passport ends less than six months after your pass. Renew your passport first, or Immigration may refuse the
                      renewal.
                    </p>
                  )}
                </section>
              )}
            </div>
            <nav aria-label="Next steps" className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <h2 className="sr-only lg:not-sr-only lg:mb-1 lg:font-display lg:text-lg lg:text-ink">Next steps</h2>
              <Link href="/student/documents" className="flex min-h-24 flex-col justify-between rounded-2xl border border-line bg-white p-4 lg:min-h-0 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:px-5 lg:transition-colors lg:hover:border-line-2 lg:hover:bg-navy-50">
                <Upload aria-hidden="true" className="size-[22px] text-navy" strokeWidth={1.75} />
                <span className="font-medium text-ink">Documents</span>
              </Link>
              <Link href="/student/profile" className="flex min-h-24 flex-col justify-between rounded-2xl border border-line bg-white p-4 lg:min-h-0 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:px-5 lg:transition-colors lg:hover:border-line-2 lg:hover:bg-navy-50">
                <IdCard aria-hidden="true" className="size-[22px] text-navy" strokeWidth={1.75} />
                <span className="font-medium text-ink">My profile</span>
              </Link>
            </nav>
          </div>
        )}
        <a href="/sign-out" className="justify-self-center py-3 text-sm text-muted underline-offset-4 hover:underline lg:hidden">
          Sign out
        </a>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
