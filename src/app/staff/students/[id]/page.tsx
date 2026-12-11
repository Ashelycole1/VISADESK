import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { StatusTag } from "@/components/status/StatusTag";
import { Avatar } from "@/components/ui/Avatar";
import { describeAudit } from "@/domain/audit-words";
import { caseLabel, reminderStatus } from "@/domain/cases/rules";
import { slotName } from "@/domain/documents/checklist";
import { rejectionText } from "@/domain/documents/review";
import { kampalaToday, passStatus } from "@/domain/status/rules";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { profilePhotoUrl } from "@/server/student/photo";
import { studentDetail } from "@/server/students/workspace";
import { CasePanel, PassPanel } from "./panels";

export const metadata = { title: "Student" };

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }).format(new Date(iso));
const EMAIL_NAMES: Record<string, string> = {
  doc_rejected: "Photo sent back",
  doc_approved: "Photo approved",
  all_approved: "All photos approved",
  case_submitted: "Submitted to immigration",
  renewed: "Pass renewed",
  reminder: "Reminder",
};

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("officer", "admin", "auditor");
  const s = await studentDetail(exec, (await params).id);
  if (!s) notFound();
  const photo = await profilePhotoUrl(s.id, { exec, storage: bucket });
  const canAct = user.role !== "auditor";
  const status = passStatus(s.expiry, kampalaToday());
  const card = "rounded-xl border border-line p-5";
  const h2 = "font-display text-lg text-ink";

  return (
    <>
      <Link href="/staff/queue" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-navy hover:bg-navy-50">
        <ChevronLeft aria-hidden="true" className="size-4" />
        Triage queue
      </Link>
      <div className="mt-2 flex items-center gap-4">
        <Avatar name={s.name} src={photo} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[26px] leading-8 text-ink">{s.name}</h1>
            <StatusTag status={status} />
            {s.case && <span className="tag tag-blue">{caseLabel(s.case.status)}</span>}
          </div>
          <p className="mt-1 text-ink-2">
            {s.country}, {s.number}, {s.isContinuing ? "continuing" : "new"} student{s.feeExempt ? ". No pass fee (East African Community)" : ""}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid content-start gap-5">
          <section aria-labelledby="pass-h" className={card}>
            <h2 id="pass-h" className={h2}>
              Student pass
            </h2>
            <PassPanel studentId={s.id} passes={s.passes} canAct={canAct} />
            {s.passportWarning && <p className="mt-3 rounded-lg bg-amber-bg p-3 text-sm text-amber">The passport ends less than six months after the pass. The student should renew the passport first.</p>}
          </section>

          <section aria-labelledby="case-h" className={card}>
            <h2 id="case-h" className={h2}>
              Renewal
            </h2>
            <CasePanel studentId={s.id} open={s.case} allApproved={s.approved === s.required} canAct={canAct} currentExpiry={s.expiry} />
          </section>

          <section aria-labelledby="docs-h" className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="docs-h" className={h2}>
                Photos
              </h2>
              <span className="text-sm text-muted">
                {s.approved} of {s.required} approved
              </span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {s.documents.map((d) => (
                <li key={`${d.docType}-${d.page}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block text-ink">{slotName(d)}</span>
                    {d.state === "rejected" && d.latest && <span className="block text-red">{rejectionText(d.latest.rejectReasons ?? [], d.latest.rejectNote)}</span>}
                  </span>
                  {d.latest ? (
                    // Every photo sent stays viewable, before and after review.
                    <Link
                      href={`/staff/review?id=${d.latest.id}`}
                      className={`tag hover:underline ${d.state === "approved" ? "tag-green" : d.state === "rejected" ? "tag-red" : "tag-blue"}`}
                    >
                      {d.state === "approved" ? "Approved, view" : d.state === "rejected" ? "Sent back, view" : "Waiting for review"}
                    </Link>
                  ) : (
                    <span className="tag tag-grey">Not sent</span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="hist-h" className={card}>
            <h2 id="hist-h" className={h2}>
              History
            </h2>
            {s.history.length ? (
              <ol className="mt-3 grid gap-2.5 text-sm">
                {s.history.map((h, i) => (
                  <li key={i} className="grid gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
                    <time className="text-muted">{when(h.at)}</time>
                    <span className="text-ink-2">
                      <span className="text-ink">{h.actor}</span>: {describeAudit(h)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-ink-2">Nothing recorded yet.</p>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-5">
          <section aria-labelledby="profile-h" className={card}>
            <h2 id="profile-h" className={h2}>
              Profile
            </h2>
            <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted">Email</dt>
              <dd className="break-all text-ink">{s.email}</dd>
              <dt className="text-muted">Phone</dt>
              <dd className="text-ink">{s.phone ?? "Not given"}</dd>
              <dt className="text-muted">Programme</dt>
              <dd className="text-ink">{[s.programme, s.year ? `year ${s.year}` : null].filter(Boolean).join(", ") || "Not given"}</dd>
              <dt className="text-muted">Faculty</dt>
              <dd className="text-ink">{s.faculty ?? "Not given"}</dd>
              <dt className="text-muted">Passport ends</dt>
              <dd className="text-ink">{s.passportExpiry ? day(s.passportExpiry) : "Not given"}</dd>
              <dt className="text-muted">Student number</dt>
              <dd className="text-ink">{s.verification === "verified" ? "Confirmed" : "Awaiting confirmation"}</dd>
            </dl>
          </section>

          <section aria-labelledby="mail-h" className={card}>
            <h2 id="mail-h" className={h2}>
              Emails to the student
            </h2>
            {s.reminders.length ? (
              <ul className="mt-3 grid gap-2 text-sm">
                {s.reminders.map((m, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span className="text-ink">{EMAIL_NAMES[m.template] ?? m.template}</span>
                    <span className="text-muted">
                      {m.status === "sent" ? when(m.at) : m.status === "queued" ? "Queued" : "Not delivered"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-2">No emails yet. A reminder would say: “{reminderStatus(s.expiry, s.daysLeft)}”</p>
            )}
          </section>

          <section aria-labelledby="notes-h" className={card}>
            <h2 id="notes-h" className={h2}>
              Office notes
            </h2>
            <p className="text-sm text-muted">Only staff see these. Add notes while reviewing photos.</p>
            {s.notes.length ? (
              <ul className="mt-3 grid gap-3 text-sm">
                {s.notes.map((n) => (
                  <li key={n.id}>
                    <p className="text-ink">{n.body}</p>
                    <p className="text-muted">
                      {n.author}, {when(n.at)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-2">No notes yet.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading the student</p>}>
      <Detail params={params} />
    </Suspense>
  );
}
