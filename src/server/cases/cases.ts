import { autoCaseStatus, type CaseStatus } from "@/domain/cases/rules";
import { checklist, progress, requiredSlots } from "@/domain/documents/checklist";
import { kampalaToday } from "@/domain/status/rules";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import { listDocuments } from "@/server/documents/uploads";
import { enqueue } from "@/server/mail/outbox";
import { insertCurrentPass, isIsoDate, isStaffWriter, STAFF_ONLY, type Exec, type FeeStatus, type Result } from "@/server/passes/passes";

export type OpenCase = { id: string; status: CaseStatus; submittedOn: string | null; openedAt: string };

const AUTO: CaseStatus[] = ["documents_pending", "under_review", "ready"];
const longDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export async function currentCase(studentId: string, exec: Exec): Promise<OpenCase | null> {
  const r = (
    await exec(
      `SELECT id, status, to_char(submitted_on, 'YYYY-MM-DD') AS submitted_on, opened_at FROM renewal_cases
        WHERE student_id = $1 AND status NOT IN ('renewed', 'closed')`,
      [studentId],
    )
  ).rows[0];
  return r
    ? { id: String(r.id), status: r.status as CaseStatus, submittedOn: r.submitted_on == null ? null : String(r.submitted_on), openedAt: new Date(r.opened_at as string).toISOString() }
    : null;
}

async function photoProgress(studentId: string, exec: Exec) {
  const s = (await exec(`SELECT is_continuing FROM students WHERE id = $1`, [studentId])).rows[0];
  return progress(checklist(requiredSlots(Boolean(s?.is_continuing)), await listDocuments(studentId, exec)));
}

/**
 * Keeps the open case in step with the photos (TECHNICAL-DESIGN section 7). Opens a case on the first photo sent
 * since the last case ended. Returns the case status, or "not_started".
 */
export async function syncCase(studentId: string, exec: Exec): Promise<CaseStatus> {
  const open = await currentCase(studentId, exec);
  if (open && !AUTO.includes(open.status)) return open.status;

  if (!open) {
    const fresh = (
      await exec(
        `SELECT 1 FROM documents d WHERE d.student_id = $1 AND d.status <> 'superseded'
            AND d.uploaded_at > COALESCE((SELECT max(closed_at) FROM renewal_cases WHERE student_id = $1), '-infinity')
          LIMIT 1`,
        [studentId],
      )
    ).rows.length;
    if (!fresh) return "not_started";
  }
  const status = autoCaseStatus(await photoProgress(studentId, exec));
  if (open) {
    if (open.status !== status) await exec(`UPDATE renewal_cases SET status = $2 WHERE id = $1`, [open.id, status]);
  } else {
    await exec(
      `INSERT INTO renewal_cases (student_id, from_pass_id, status)
       VALUES ($1, (SELECT id FROM pass_records WHERE student_id = $1 AND is_current), $2)`,
      [studentId, status],
    );
  }
  return status;
}

/** Staff open a renewal before the student sends anything. */
export async function openCase(actor: AppUser, studentId: string, exec: Exec): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  if (await currentCase(studentId, exec)) return { ok: false, error: "This student already has an open renewal." };
  const status = autoCaseStatus(await photoProgress(studentId, exec));
  const { rows } = await exec(
    `INSERT INTO renewal_cases (student_id, from_pass_id, status)
     VALUES ($1, (SELECT id FROM pass_records WHERE student_id = $1 AND is_current), $2) RETURNING id`,
    [studentId, status],
  );
  await audit({ actorId: actor.id, action: "case.open", entity: "renewal_cases", entityId: String(rows[0].id) }, exec);
  return { ok: true };
}

async function caseRow(caseId: string, exec: Exec) {
  if (!/^[0-9a-f-]{36}$/.test(caseId)) return null;
  return (
    await exec(
      `SELECT c.id, c.status, c.student_id, s.full_name, s.email::text AS email,
              (SELECT to_char(expiry_date, 'YYYY-MM-DD') FROM pass_records WHERE student_id = c.student_id AND is_current) AS current_expiry
         FROM renewal_cases c JOIN students s ON s.id = c.student_id WHERE c.id = $1`,
      [caseId],
    )
  ).rows[0];
}

const first = (full: unknown) => String(full).trim().split(/\s+/)[0];

/** The officer records the day the application went to Immigration (FR-18). */
export async function submitCase(actor: AppUser, caseId: string, submittedOn: string, exec: Exec): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  const c = await caseRow(caseId, exec);
  if (!c) return { ok: false, error: "This renewal no longer exists." };
  if (c.status !== "ready") return { ok: false, error: "Approve every photo before submitting." };
  if (!isIsoDate(submittedOn)) return { ok: false, error: "Enter the day it was handed to immigration." };
  if (submittedOn > kampalaToday()) return { ok: false, error: "The date cannot be in the future." };
  await exec(`UPDATE renewal_cases SET status = 'submitted', submitted_on = $2 WHERE id = $1`, [caseId, submittedOn]);
  await audit({ actorId: actor.id, action: "case.submit", entity: "renewal_cases", entityId: caseId }, exec);
  await enqueue(exec, { to: String(c.email), priority: 1, template: "case_submitted", data: { name: first(c.full_name), date: longDate(submittedOn) } });
  return { ok: true };
}

/** Renewed: the new pass becomes current, the old one is kept as history, the case ends (FR-20). */
export async function renewCase(
  actor: AppUser,
  caseId: string,
  p: { newExpiry: string; issue?: string | null; durationMonths: number; feeStatus: FeeStatus },
  exec: Exec,
): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  const c = await caseRow(caseId, exec);
  if (!c) return { ok: false, error: "This renewal no longer exists." };
  if (c.status !== "submitted") return { ok: false, error: "Submit the case to immigration first." };
  if (!isIsoDate(p.newExpiry)) return { ok: false, error: "Enter the new end date from the new visa page." };
  if (c.current_expiry && p.newExpiry <= String(c.current_expiry)) return { ok: false, error: "The new end date must be after the current one." };
  if (![3, 6, 12].includes(p.durationMonths)) return { ok: false, error: "A pass lasts 3, 6 or 12 months." };

  const studentId = String(c.student_id);
  const newPass = await insertCurrentPass(actor, studentId, { expiry: p.newExpiry, issue: p.issue, durationMonths: p.durationMonths, feeStatus: p.feeStatus }, exec);
  await exec(`UPDATE renewal_cases SET status = 'renewed', new_pass_id = $2, closed_at = now() WHERE id = $1`, [caseId, newPass]);
  await audit({ actorId: actor.id, action: "case.renew", entity: "renewal_cases", entityId: caseId }, exec);
  await enqueue(exec, { to: String(c.email), priority: 1, template: "renewed", data: { name: first(c.full_name), expiry: longDate(p.newExpiry) } });
  return { ok: true };
}

/** Withdrawn, graduated or cancelled (FR-18). */
export async function closeCase(actor: AppUser, caseId: string, reason: string, exec: Exec): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  const why = reason.trim().slice(0, 200);
  if (!why) return { ok: false, error: "Say why the case is closed." };
  const { rows } = await exec(
    `UPDATE renewal_cases SET status = 'closed', closed_at = now() WHERE id = $1 AND status NOT IN ('renewed', 'closed') RETURNING id`,
    [caseId],
  );
  if (!rows.length) return { ok: false, error: "This renewal is already closed." };
  await audit({ actorId: actor.id, action: "case.close", entity: "renewal_cases", entityId: caseId, meta: { reason: why } }, exec);
  return { ok: true };
}
