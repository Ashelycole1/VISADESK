"use client";
import { useState, useTransition } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import { caseLabel } from "@/domain/cases/rules";
import { kampalaToday } from "@/domain/status/rules";
import type { OpenCase } from "@/server/cases/cases";
import type { PassRecord } from "@/server/passes/passes";
import { closeCaseAction, openCaseAction, recordPassAction, renewCaseAction, submitCaseAction, verifyPassAction } from "../actions";

type Result = { ok: true } | { ok: false; error: string };

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const field = "h-10 w-full rounded-lg border border-line-2 bg-white px-3 text-sm text-ink";
const primary = "h-10 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover disabled:opacity-50";
const secondary = "h-10 rounded-lg border border-line-2 px-4 text-sm font-medium text-ink hover:bg-navy-50 disabled:opacity-50";
const FEES = [
  ["unpaid", "Not paid"],
  ["paid", "Paid"],
  ["exempt", "No fee (East African Community)"],
] as const;

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setError(null);
        after?.();
      } else setError(r.error);
    });
  const message = error && (
    <p role="alert" className="mt-2 text-sm text-red">
      {error}
    </p>
  );
  return { pending, run, message };
}

/** Pass end date with verification, history and recording a pass (FR-16, FR-17). */
export function PassPanel({ studentId, passes, canAct }: { studentId: string; passes: PassRecord[]; canAct: boolean }) {
  const { pending, run, message } = useAction();
  const [adding, setAdding] = useState(false);
  const current = passes.find((p) => p.current);
  const old = passes.filter((p) => !p.current);

  return (
    <>
      {current ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-ink">
              Ends <span className="font-medium">{day(current.expiry)}</span>
              {current.durationMonths ? `, ${current.durationMonths} months` : ""}
            </p>
            <p className="text-sm text-ink-2">
              {current.verified ? `Verified${current.verifiedBy ? ` by ${current.verifiedBy}` : ""}` : "Not verified: entered by the student"}
              {`. Fee ${FEES.find((f) => f[0] === current.feeStatus)?.[1].toLowerCase()}.`}
            </p>
          </div>
          {canAct && !current.verified && (
            <button type="button" disabled={pending} onClick={() => run(() => verifyPassAction(studentId, current.id))} className={primary}>
              Verify against the visa page
            </button>
          )}
        </div>
      ) : (
        <p className="mt-2 text-ink-2">No pass recorded. The student can enter the end date from their visa page, or you can record it here.</p>
      )}
      {message}

      {canAct && !adding && (
        <button type="button" onClick={() => setAdding(true)} className={`${secondary} mt-3`}>
          Record a pass
        </button>
      )}
      {canAct && adding && (
        <PassForm
          submitLabel="Save pass"
          onCancel={() => setAdding(false)}
          onSubmit={(f) => run(() => recordPassAction(studentId, f), () => setAdding(false))}
          pending={pending}
          withIssue
        />
      )}

      {old.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-navy">Earlier passes ({old.length})</summary>
          <ul className="mt-2 grid gap-1.5 text-ink-2">
            {old.map((p) => (
              <li key={p.id}>
                Ended {day(p.expiry)}
                {p.verified ? "" : " (not verified)"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function PassForm({
  submitLabel,
  onSubmit,
  onCancel,
  pending,
  withIssue = false,
}: {
  submitLabel: string;
  onSubmit: (f: { expiry: string; issue: string; durationMonths: string; feeStatus: string }) => void;
  onCancel: () => void;
  pending: boolean;
  withIssue?: boolean;
}) {
  return (
    <form
      className="mt-3 grid gap-3 rounded-lg bg-navy-50 p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        onSubmit({ expiry: String(d.get("expiry")), issue: String(d.get("issue") ?? ""), durationMonths: String(d.get("duration")), feeStatus: String(d.get("fee")) });
      }}
    >
      <label className="grid gap-1 text-sm text-ink">
        End date on the visa page
        <input type="date" name="expiry" required className={field} />
      </label>
      {withIssue && (
        <label className="grid gap-1 text-sm text-ink">
          Issue date (optional)
          <input type="date" name="issue" className={field} />
        </label>
      )}
      <label className="grid gap-1 text-sm text-ink">
        Length
        <select name="duration" defaultValue="12" className={field}>
          <option value="3">3 months</option>
          <option value="6">6 months</option>
          <option value="12">12 months</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm text-ink">
        Fee
        <select name="fee" defaultValue="paid" className={field}>
          {FEES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={pending} className={primary}>
          {submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The open renewal and the next step the office can take (FR-18, FR-20). */
export function CasePanel({
  studentId,
  open,
  allApproved,
  canAct,
  currentExpiry,
}: {
  studentId: string;
  open: OpenCase | null;
  allApproved: boolean;
  canAct: boolean;
  currentExpiry: string | null;
}) {
  const { pending, run, message } = useAction();
  const [step, setStep] = useState<"none" | "renew" | "close">("none");

  if (!open) {
    return (
      <>
        <p className="mt-2 text-ink-2">No renewal open. One opens on its own when the student sends a photo.</p>
        {canAct && (
          <button type="button" disabled={pending} onClick={() => run(() => openCaseAction(studentId))} className={`${secondary} mt-3`}>
            Open a renewal now
          </button>
        )}
        {message}
      </>
    );
  }

  const stages = ["documents_pending", "under_review", "ready", "submitted"] as const;
  const at = stages.indexOf(open.status as (typeof stages)[number]);

  return (
    <>
      <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label="Renewal stages">
        {stages.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined} className="grid gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= at ? "bg-navy" : "bg-navy-100"}`} />
            <span className={`text-xs leading-4 ${i === at ? "font-medium text-ink" : "text-muted"}`}>{caseLabel(s)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-ink-2">
        {open.status === "submitted" && open.submittedOn
          ? `Handed to immigration on ${day(open.submittedOn)}. When the new pass comes back, record its end date.`
          : open.status === "ready"
            ? "Every photo is approved. Record the day you hand the file to immigration."
            : allApproved
              ? "Every photo is approved."
              : "Waiting for the student's photos and the office's review."}
      </p>

      {canAct && (
        <div className="mt-3 flex flex-wrap gap-2">
          {open.status === "ready" && (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const d = String(new FormData(e.currentTarget).get("on"));
                run(() => submitCaseAction(studentId, open.id, d));
              }}
            >
              <label className="grid gap-1 text-sm text-ink">
                Handed to immigration on
                <input type="date" name="on" required defaultValue={kampalaToday()} max={kampalaToday()} className={field} />
              </label>
              <button type="submit" disabled={pending} className={primary}>
                Record as submitted
              </button>
            </form>
          )}
          {open.status === "submitted" && step !== "renew" && (
            <button type="button" onClick={() => setStep("renew")} className={primary}>
              Record the new pass
            </button>
          )}
          {step !== "close" && (
            <button type="button" onClick={() => setStep("close")} className={secondary}>
              Close this renewal
            </button>
          )}
        </div>
      )}

      {step === "renew" && (
        <>
          <p className="mt-3 text-sm text-ink-2">{currentExpiry ? `The current pass ends ${day(currentExpiry)}. ` : ""}The new pass becomes current and the old one is kept in the history.</p>
          <PassForm submitLabel="Mark as renewed" pending={pending} onCancel={() => setStep("none")} onSubmit={(f) => run(() => renewCaseAction(studentId, open.id, f), () => setStep("none"))} />
        </>
      )}
      {step === "close" && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-navy-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const why = String(new FormData(e.currentTarget).get("why"));
            run(() => closeCaseAction(studentId, open.id, why), () => setStep("none"));
          }}
        >
          <label className="grid min-w-52 flex-1 gap-1 text-sm text-ink">
            Why is it closed?
            <select name="why" className={field} defaultValue="Graduated">
              <option>Graduated</option>
              <option>Withdrew from the university</option>
              <option>Left Uganda</option>
              <option>Cancelled</option>
            </select>
          </label>
          <ConfirmButton
            disabled={pending}
            className={secondary}
            title="Close this renewal?"
            body="It stops here and leaves the to-do lists. To start again later, the office opens a new renewal."
            confirmLabel="Close renewal"
          >
            Close renewal
          </ConfirmButton>
          <button type="button" onClick={() => setStep("none")} className="h-10 px-3 text-sm font-medium text-navy">
            Keep it open
          </button>
        </form>
      )}
      {message}
    </>
  );
}
