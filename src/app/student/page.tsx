import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert, IdCard, Upload } from "lucide-react";
import { StudentHeader } from "@/components/shell/StudentHeader";
import { firstName } from "@/components/shell/initials";
import { StatusTag } from "@/components/status/StatusTag";
import { kampalaToday, passStatus } from "@/domain/status/rules";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { passHistory } from "@/server/passes/passes";
import { getProfile } from "@/server/student/profile";
import { PassEntry } from "./pass-entry";

const longDate = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

async function Home() {
  const user = await requireRole("student");
  const profile = await getProfile(user.id, exec);
  const current = profile ? ((await passHistory(profile.id, exec)).find((p) => p.current) ?? null) : null;
  const name = firstName(profile?.fullName ?? user.name);

  return (
    <>
      <StudentHeader user={user} title={`Hello, ${name}`} />
      <div className="mx-auto -mt-3 grid max-w-xl gap-4 px-4">
        {!profile ? (
          <section aria-labelledby="start-h" className="rounded-2xl border border-line bg-white p-5">
            <h2 id="start-h" className="font-display text-lg text-ink">
              Start with your profile
            </h2>
            <p className="mt-1.5 text-ink-2">
              Tell the office who you are: your nationality, student number and passport. It takes about three minutes, and the
              office uses it to track your pass and remind you before it ends.
            </p>
            <Link
              href="/student/profile"
              className="mt-4 flex h-12 items-center justify-center rounded-xl bg-navy font-medium text-white hover:bg-navy-hover"
            >
              Fill in my profile
            </Link>
          </section>
        ) : (
          <>
            <section aria-labelledby="pass-h" className="rounded-2xl border border-line bg-white p-5">
              <h2 id="pass-h" className="text-sm text-muted">
                Your student pass
              </h2>
              <div className="mt-2">
                <StatusTag status={passStatus(profile.passExpiry, kampalaToday())} />
              </div>
              <p className="mt-3 text-ink-2">
                {profile.passExpiry
                  ? `Your pass ends on ${longDate(profile.passExpiry)}.`
                  : "Tell us when your pass ends, so we can remind you before it does."}
              </p>
              <PassEntry current={current ? { expiry: current.expiry, verified: current.verified } : null} />
              {profile.verification === "pending" && (
                <p className="mt-3 rounded-lg bg-navy-50 px-3 py-2.5 text-sm text-ink-2">
                  Waiting for the office to confirm your student number. You can still get your documents ready.
                </p>
              )}
              {profile.passportWarning && (
                <p className="mt-3 flex gap-2 rounded-lg bg-amber-bg px-3 py-2.5 text-sm text-amber">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  Your passport ends less than six months after your pass. Renew your passport first, or Immigration may refuse the
                  renewal.
                </p>
              )}
            </section>
            <nav aria-label="Next steps" className="grid grid-cols-2 gap-3">
              <Link href="/student/documents" className="flex min-h-24 flex-col justify-between rounded-2xl border border-line bg-white p-4">
                <Upload aria-hidden="true" className="size-[22px] text-navy" strokeWidth={1.75} />
                <span className="font-medium text-ink">Documents</span>
              </Link>
              <Link href="/student/profile" className="flex min-h-24 flex-col justify-between rounded-2xl border border-line bg-white p-4">
                <IdCard aria-hidden="true" className="size-[22px] text-navy" strokeWidth={1.75} />
                <span className="font-medium text-ink">My profile</span>
              </Link>
            </nav>
          </>
        )}
        <a href="/sign-out" className="justify-self-center py-3 text-sm text-muted underline-offset-4 hover:underline">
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
