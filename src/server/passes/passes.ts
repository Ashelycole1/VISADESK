import { daysBetween, kampalaToday } from "@/domain/status/rules";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";

export type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export type Result = { ok: true } | { ok: false; error: string };
export type FeeStatus = "unpaid" | "paid" | "exempt";

export const isStaffWriter = (u: AppUser) => u.role === "officer" || u.role === "admin";
export const STAFF_ONLY = { ok: false as const, error: "Only office staff can do this." };

/** A real calendar date in YYYY-MM-DD form. */
export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export type PassRecord = {
  id: string;
  expiry: string;
  issue: string | null;
  durationMonths: number | null;
  feeStatus: FeeStatus;
  verified: boolean;
  verifiedBy: string | null;
  current: boolean;
  createdAt: string;
};

/** The student types the end date from their visa page; it stays "Not verified" until an officer checks it (FR-17). */
export async function enterOwnExpiry(user: AppUser, expiry: string, exec: Exec): Promise<Result> {
  if (user.role !== "student") return { ok: false, error: "Only the student can do this." };
  if (!isIsoDate(expiry)) return { ok: false, error: "Enter the end date shown on your visa page." };
  const days = daysBetween(kampalaToday(), expiry);
  if (days < -5 * 365) return { ok: false, error: "Check the year: that date is more than 5 years ago." };
  if (days > 13 * 31) return { ok: false, error: "Check the year: a student pass lasts at most 12 months." };

  const s = (await exec(`SELECT id FROM students WHERE user_id = $1`, [user.id])).rows[0];
  if (!s) return { ok: false, error: "Fill in your profile first." };
  const studentId = String(s.id);
  const current = (await exec(`SELECT id, expiry_verified FROM pass_records WHERE student_id = $1 AND is_current`, [studentId])).rows[0];
  if (current?.expiry_verified) return { ok: false, error: "The office has checked your pass already. If it changed, write to the office." };

  let passId: string;
  if (current) {
    passId = String(current.id);
    await exec(`UPDATE pass_records SET expiry_date = $2 WHERE id = $1`, [passId, expiry]);
  } else {
    passId = String((await exec(`INSERT INTO pass_records (student_id, expiry_date) VALUES ($1, $2) RETURNING id`, [studentId, expiry])).rows[0].id);
  }
  await audit({ actorId: user.id, action: "pass.student_entry", entity: "pass_records", entityId: passId }, exec);
  return { ok: true };
}

/** An officer confirms the date against the visa page photo. */
export async function verifyPass(actor: AppUser, passId: string, exec: Exec): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  const { rows } = await exec(
    `UPDATE pass_records SET expiry_verified = true, verified_by = $2, verified_at = now() WHERE id = $1 AND NOT expiry_verified RETURNING id`,
    [passId, actor.id],
  );
  if (!rows.length) return { ok: false, error: "This pass is already verified." };
  await audit({ actorId: actor.id, action: "pass.verify", entity: "pass_records", entityId: passId }, exec);
  return { ok: true };
}

/** Inserts a verified current pass and archives the previous one. Shared by recordPass and renewals. */
export async function insertCurrentPass(
  actor: AppUser,
  studentId: string,
  p: { expiry: string; issue?: string | null; durationMonths?: number | null; feeStatus: FeeStatus },
  exec: Exec,
): Promise<string> {
  await exec(`UPDATE pass_records SET is_current = false WHERE student_id = $1 AND is_current`, [studentId]);
  const { rows } = await exec(
    `INSERT INTO pass_records (student_id, issue_date, expiry_date, duration_months, fee_status, expiry_verified, verified_by, verified_at)
     VALUES ($1, $2, $3, $4, $5, true, $6, now()) RETURNING id`,
    [studentId, p.issue ?? null, p.expiry, p.durationMonths ?? null, p.feeStatus, actor.id],
  );
  return String(rows[0].id);
}

/** Staff record a pass they have seen (FR-16, FR-20 history). */
export async function recordPass(
  actor: AppUser,
  studentId: string,
  p: { expiry: string; issue?: string | null; durationMonths?: number | null; feeStatus: FeeStatus },
  exec: Exec,
): Promise<Result> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  if (!isIsoDate(p.expiry)) return { ok: false, error: "Enter the end date shown on the visa page." };
  if (p.issue && !isIsoDate(p.issue)) return { ok: false, error: "Enter the issue date shown on the visa page, or leave it empty." };
  if (p.durationMonths != null && ![3, 6, 12].includes(p.durationMonths)) return { ok: false, error: "A pass lasts 3, 6 or 12 months." };
  const id = await insertCurrentPass(actor, studentId, p, exec);
  await audit({ actorId: actor.id, action: "pass.record", entity: "pass_records", entityId: id }, exec);
  return { ok: true };
}

/** Every pass the student has had, newest first. */
export async function passHistory(studentId: string, exec: Exec): Promise<PassRecord[]> {
  const { rows } = await exec(
    `SELECT p.id, to_char(p.expiry_date, 'YYYY-MM-DD') AS expiry, to_char(p.issue_date, 'YYYY-MM-DD') AS issue, p.duration_months,
            p.fee_status, p.expiry_verified, u.name AS verified_by, p.is_current, p.created_at
       FROM pass_records p LEFT JOIN users u ON u.id = p.verified_by
      WHERE p.student_id = $1 ORDER BY p.is_current DESC, p.created_at DESC`,
    [studentId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    expiry: String(r.expiry),
    issue: r.issue == null ? null : String(r.issue),
    durationMonths: r.duration_months == null ? null : Number(r.duration_months),
    feeStatus: r.fee_status as FeeStatus,
    verified: Boolean(r.expiry_verified),
    verifiedBy: r.verified_by == null ? null : String(r.verified_by),
    current: Boolean(r.is_current),
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}
