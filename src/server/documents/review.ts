import { checklist, progress, requiredSlots, slotName } from "@/domain/documents/checklist";
import { isRejectCode, rejectionText } from "@/domain/documents/review";
import { DOCUMENT_TYPES } from "@/domain/policy";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import { syncCase } from "@/server/cases/cases";
import { enqueue } from "@/server/mail/outbox";
import { listDocuments } from "./uploads";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
type Result = { ok: true } | { ok: false; error: string };

/** Emails wait this long so an 8-second undo can still cancel them (FR-26a). */
const UNDO_GRACE_SECONDS = 10;

/** Officers and admins decide; auditors only look. */
const isStaff = (u: AppUser) => u.role === "officer" || u.role === "admin";
const docType = (code: string) => DOCUMENT_TYPES.find((d) => d.code === code);
const nameOf = (code: string, page: number) => {
  const t = docType(code);
  return t ? slotName({ label: t.label, page, pages: t.pages }) : code;
};
const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;

export type QueueItem = {
  id: string;
  name: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  country: string;
  uploadedAt: string;
};

/** Photos waiting for a decision, oldest first (FR-22). */
export async function reviewQueue(exec: Exec): Promise<QueueItem[]> {
  const { rows } = await exec(
    `SELECT d.id, d.doc_type, d.page, d.uploaded_at, s.id AS student_id, s.full_name, s.student_number, c.name AS country
       FROM documents d JOIN students s ON s.id = d.student_id JOIN countries c ON c.code = s.nationality_code
      WHERE d.status = 'uploaded' AND s.is_active
      ORDER BY d.uploaded_at, d.id`,
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: nameOf(String(r.doc_type), Number(r.page)),
    studentId: String(r.student_id),
    studentName: String(r.full_name),
    studentNumber: String(r.student_number),
    country: String(r.country),
    uploadedAt: new Date(r.uploaded_at as string).toISOString(),
  }));
}

export type ReviewDetail = QueueItem & {
  hint: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  previousId: string | null;
  approved: number;
  total: number;
  isContinuing: boolean;
  status: string;
  /** Who decided and when, once a photo is reviewed; kept so staff can look back at it later. */
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectReasons: string[] | null;
  rejectNote: string | null;
};

/** One photo with what the viewer needs: the rule, the previous version, the student's progress (FR-23). */
export async function reviewDetail(id: string, exec: Exec): Promise<ReviewDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const r = (
    await exec(
      `SELECT d.id, d.doc_type, d.page, d.version, d.status, d.width, d.height, d.size_bytes, d.uploaded_at,
              d.reviewed_at, d.reject_reasons, d.reject_note, u.name AS reviewer,
              s.id AS student_id, s.full_name, s.student_number, s.is_continuing, c.name AS country,
              (SELECT p.id FROM documents p WHERE p.student_id = d.student_id AND p.doc_type = d.doc_type AND p.page = d.page
                  AND p.version < d.version ORDER BY p.version DESC LIMIT 1) AS previous_id
         FROM documents d JOIN students s ON s.id = d.student_id JOIN countries c ON c.code = s.nationality_code
         LEFT JOIN users u ON u.id = d.reviewed_by
        WHERE d.id = $1`,
      [id],
    )
  ).rows[0];
  if (!r) return null;
  const studentId = String(r.student_id);
  const p = progress(checklist(requiredSlots(Boolean(r.is_continuing)), await listDocuments(studentId, exec)));
  return {
    id: String(r.id),
    name: nameOf(String(r.doc_type), Number(r.page)),
    studentId,
    studentName: String(r.full_name),
    studentNumber: String(r.student_number),
    country: String(r.country),
    uploadedAt: new Date(r.uploaded_at as string).toISOString(),
    hint: docType(String(r.doc_type))?.hint ?? "",
    width: r.width == null ? null : Number(r.width),
    height: r.height == null ? null : Number(r.height),
    sizeBytes: Number(r.size_bytes),
    previousId: r.previous_id == null ? null : String(r.previous_id),
    approved: p.approved,
    total: p.total,
    isContinuing: Boolean(r.is_continuing),
    status: String(r.status),
    reviewedBy: r.reviewer == null ? null : String(r.reviewer),
    reviewedAt: r.reviewed_at == null ? null : new Date(r.reviewed_at as string).toISOString(),
    rejectReasons: (r.reject_reasons as string[] | null) ?? null,
    rejectNote: (r.reject_note as string | null) ?? null,
  };
}

export type ReviewedItem = QueueItem & {
  decision: "approved" | "rejected";
  /** False once the student has sent a newer version of the same page. */
  isLatest: boolean;
  reviewedBy: string | null;
  reviewedAt: string;
};

/** Photos already decided, newest decision first, so staff can open any of them again later. */
export async function recentlyReviewed(exec: Exec, limit = 30): Promise<ReviewedItem[]> {
  const { rows } = await exec(
    `SELECT d.id, d.doc_type, d.page, d.uploaded_at, d.reviewed_at, d.status, d.reject_reasons IS NOT NULL AS was_rejected,
            NOT EXISTS (SELECT 1 FROM documents n WHERE n.student_id = d.student_id AND n.doc_type = d.doc_type
                           AND n.page = d.page AND n.version > d.version) AS is_latest,
            u.name AS reviewer, s.id AS student_id, s.full_name, s.student_number, c.name AS country
       FROM documents d JOIN students s ON s.id = d.student_id JOIN countries c ON c.code = s.nationality_code
       LEFT JOIN users u ON u.id = d.reviewed_by
      WHERE d.reviewed_at IS NOT NULL
      ORDER BY d.reviewed_at DESC, d.id
      LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: nameOf(String(r.doc_type), Number(r.page)),
    studentId: String(r.student_id),
    studentName: String(r.full_name),
    studentNumber: String(r.student_number),
    country: String(r.country),
    uploadedAt: new Date(r.uploaded_at as string).toISOString(),
    // A superseded photo keeps its reasons: if it has them, it was sent back.
    decision: r.status === "rejected" || (r.status === "superseded" && r.was_rejected) ? "rejected" : "approved",
    isLatest: Boolean(r.is_latest),
    reviewedBy: r.reviewer == null ? null : String(r.reviewer),
    reviewedAt: new Date(r.reviewed_at as string).toISOString(),
  }));
}

async function student(exec: Exec, studentId: string) {
  const r = (await exec(`SELECT full_name, email::text AS email, is_continuing FROM students WHERE id = $1`, [studentId])).rows[0];
  return { name: firstName(String(r.full_name)), email: String(r.email), isContinuing: Boolean(r.is_continuing) };
}

async function allApproved(exec: Exec, studentId: string, isContinuing: boolean) {
  const p = progress(checklist(requiredSlots(isContinuing), await listDocuments(studentId, exec)));
  return p.approved === p.total;
}

/** Approve, or reject with at least one reason; the student is emailed after the undo window (FR-24, FR-38). */
export async function decide(
  actor: AppUser,
  id: string,
  input: { decision: "approve" } | { decision: "reject"; reasons: string[]; note?: string },
  exec: Exec,
): Promise<Result> {
  if (!isStaff(actor)) return { ok: false, error: "Only office staff can review photos." };
  const reject = input.decision === "reject";
  const reasons = reject ? input.reasons.filter(isRejectCode) : [];
  if (reject && !reasons.length) return { ok: false, error: "Choose a reason, so the student knows what to fix." };
  const note = reject ? (input.note ?? "").trim().slice(0, 500) || null : null;
  if (!/^[0-9a-f-]{36}$/.test(id)) return { ok: false, error: "This photo was already reviewed or replaced." };

  const { rows } = await exec(
    `UPDATE documents SET status = $2, reject_reasons = $3, reject_note = $4, reviewed_by = $5, reviewed_at = now()
      WHERE id = $1 AND status = 'uploaded' RETURNING student_id, doc_type, page`,
    [id, reject ? "rejected" : "approved", reject ? reasons : null, note, actor.id],
  );
  const doc = rows[0];
  if (!doc) return { ok: false, error: "This photo was already reviewed or replaced." };

  const studentId = String(doc.student_id);
  await syncCase(studentId, exec);
  const document = nameOf(String(doc.doc_type), Number(doc.page));
  const s = await student(exec, studentId);
  await audit(
    { actorId: actor.id, action: reject ? "document.reject" : "document.approve", entity: "documents", entityId: id, meta: reject ? { reasons } : undefined },
    exec,
  );
  const mail = { to: s.email, priority: 1 as const, delaySeconds: UNDO_GRACE_SECONDS };
  if (reject) {
    await enqueue(exec, { ...mail, template: "doc_rejected", data: { name: s.name, document, reason: rejectionText(reasons, note), ref: id } });
  } else if (await allApproved(exec, studentId, s.isContinuing)) {
    await enqueue(exec, { ...mail, template: "all_approved", data: { name: s.name, ref: id } });
  } else {
    await enqueue(exec, { ...mail, template: "doc_approved", data: { name: s.name, document, ref: id } });
  }
  return { ok: true };
}

/** Takes back the actor's own decision within the undo window, and its unsent email (FR-26a). */
export async function undoDecision(actor: AppUser, id: string, exec: Exec): Promise<Result> {
  const late = { ok: false as const, error: "It is too late to undo this." };
  if (!isStaff(actor) || !/^[0-9a-f-]{36}$/.test(id)) return late;
  const { rows } = await exec(
    `UPDATE documents SET status = 'uploaded', reject_reasons = NULL, reject_note = NULL, reviewed_by = NULL, reviewed_at = NULL
      WHERE id = $1 AND reviewed_by = $2 AND status IN ('approved', 'rejected') AND reviewed_at > now() - interval '10 seconds'
      RETURNING student_id`,
    [id, actor.id],
  );
  if (!rows.length) return late;
  await syncCase(String(rows[0].student_id), exec);
  await exec(`DELETE FROM email_outbox WHERE status = 'queued' AND data->>'ref' = $1`, [id]);
  await audit({ actorId: actor.id, action: "document.undo", entity: "documents", entityId: id }, exec);
  return { ok: true };
}

/** Approves every photo the student has waiting (FR-25). One email, only if that completes the list. */
export async function approveAll(actor: AppUser, studentId: string, exec: Exec): Promise<{ ok: true; approved: number } | { ok: false; error: string }> {
  if (!isStaff(actor)) return { ok: false, error: "Only office staff can review photos." };
  const { rows } = await exec(
    `UPDATE documents SET status = 'approved', reviewed_by = $2, reviewed_at = now()
      WHERE student_id = $1 AND status = 'uploaded' RETURNING id`,
    [studentId, actor.id],
  );
  if (rows.length) {
    await syncCase(studentId, exec);
    await audit({ actorId: actor.id, action: "document.approve_all", entity: "students", entityId: studentId, meta: { count: rows.length } }, exec);
    const s = await student(exec, studentId);
    if (await allApproved(exec, studentId, s.isContinuing)) {
      await enqueue(exec, { to: s.email, priority: 1, delaySeconds: UNDO_GRACE_SECONDS, template: "all_approved", data: { name: s.name } });
    }
  }
  return { ok: true, approved: rows.length };
}

export type Note = { id: string; body: string; author: string; at: string };

/** Internal notes on a student; never shown to the student (FR-26). */
export async function addNote(actor: AppUser, studentId: string, body: string, exec: Exec): Promise<Result> {
  if (!isStaff(actor)) return { ok: false, error: "Only office staff can add notes." };
  const text = body.trim().slice(0, 2000);
  if (!text) return { ok: false, error: "Write a note first." };
  const { rows } = await exec(`INSERT INTO notes (student_id, author_id, body) VALUES ($1, $2, $3) RETURNING id`, [studentId, actor.id, text]);
  await audit({ actorId: actor.id, action: "note.add", entity: "notes", entityId: String(rows[0].id) }, exec);
  return { ok: true };
}

export async function listNotes(studentId: string, exec: Exec): Promise<Note[]> {
  const { rows } = await exec(
    `SELECT n.id, n.body, n.created_at, u.name FROM notes n JOIN users u ON u.id = n.author_id
      WHERE n.student_id = $1 ORDER BY n.created_at DESC, n.id DESC`,
    [studentId],
  );
  return rows.map((r) => ({ id: String(r.id), body: String(r.body), author: String(r.name), at: new Date(r.created_at as string).toISOString() }));
}

/** For the sidebar badge on "Review photos". */
export async function reviewCount(exec: Exec): Promise<number> {
  const { rows } = await exec(
    `SELECT count(*)::int AS n FROM documents d JOIN students s ON s.id = d.student_id WHERE d.status = 'uploaded' AND s.is_active`,
  );
  return Number(rows[0].n);
}
