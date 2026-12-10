import { actionNeeded, reminderStatus, type RunwayGroup } from "@/domain/cases/rules";
import { checklist, requiredSlots, type ChecklistItem } from "@/domain/documents/checklist";
import { PENALTY_USD_PER_DAY } from "@/domain/policy";
import type { Validity } from "@/domain/status/rules";
import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import { currentCase, type OpenCase } from "@/server/cases/cases";
import { listNotes, type Note } from "@/server/documents/review";
import { listDocuments } from "@/server/documents/uploads";
import { enqueue } from "@/server/mail/outbox";
import { isStaffWriter, passHistory, STAFF_ONLY, type Exec, type PassRecord } from "@/server/passes/passes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type StudentRow = {
  id: string;
  name: string;
  number: string;
  email: string;
  programme: string | null;
  year: number | null;
  country: string;
  countryCode: string;
  feeExempt: boolean;
  expiry: string | null;
  daysLeft: number | null;
  validity: Validity;
  group: RunwayGroup;
  caseStatus: string;
  passVerified: boolean;
  passportWarning: boolean;
  approved: number;
  required: number;
};

/** One row per active student, with the live status, runway group and photo counts. */
const BASE = `
  SELECT s.id, s.full_name, s.student_number, s.email::text AS email, s.programme, s.year_of_study,
         c.name AS country, c.code AS country_code, c.fee_exempt,
         to_char(st.expiry_date, 'YYYY-MM-DD') AS expiry, st.days_left, st.validity, st.case_status, st.passport_warning,
         COALESCE(p.expiry_verified, false) AS pass_verified,
         CASE WHEN st.validity = 'no_record' THEN 'no_record' WHEN st.days_left < 0 THEN 'expired'
              WHEN st.days_left <= 30 THEN 'd0_30' WHEN st.days_left <= 60 THEN 'd31_60'
              WHEN st.days_left <= 90 THEN 'd61_90' ELSE 'over90' END AS grp,
         (SELECT count(DISTINCT (d.doc_type, d.page)) FROM documents d
           WHERE d.student_id = s.id AND d.status = 'approved')::int AS approved,
         (SELECT COALESCE(sum(t.pages), 0) FROM document_types t
           WHERE t.is_active AND (t.applies_to = 'all' OR (t.applies_to = 'continuing' AND s.is_continuing)))::int AS required
    FROM student_status st
    JOIN students s ON s.id = st.student_id
    JOIN countries c ON c.code = s.nationality_code
    LEFT JOIN pass_records p ON p.id = st.pass_id`;

function toRow(r: Record<string, unknown>): StudentRow {
  return {
    id: String(r.id),
    name: String(r.full_name),
    number: String(r.student_number),
    email: String(r.email),
    programme: r.programme == null ? null : String(r.programme),
    year: r.year_of_study == null ? null : Number(r.year_of_study),
    country: String(r.country),
    countryCode: String(r.country_code),
    feeExempt: Boolean(r.fee_exempt),
    expiry: r.expiry == null ? null : String(r.expiry),
    daysLeft: r.days_left == null ? null : Number(r.days_left),
    validity: r.validity as Validity,
    group: r.grp as RunwayGroup,
    caseStatus: String(r.case_status),
    passVerified: Boolean(r.pass_verified),
    passportWarning: Boolean(r.passport_warning),
    approved: Number(r.approved),
    required: Number(r.required),
  };
}

export type StudentFilters = {
  q?: string;
  group?: string;
  caseStatus?: string;
  nationality?: string;
  feeExempt?: boolean;
  docsIncomplete?: boolean;
  sort?: "days" | "name" | "nationality";
  desc?: boolean;
  page?: number;
  pageSize?: number;
};

const SORTS = {
  days: "days_left ASC NULLS LAST, full_name",
  name: "full_name",
  nationality: "country, full_name",
} as const;

/** The triage list: global search, filters, sorting and pages (FR-29, FR-30). */
export async function listStudents(exec: Exec, f: StudentFilters): Promise<{ rows: StudentRow[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll("?", `$${params.length}`));
  };
  const q = f.q?.trim();
  if (q) add("(full_name ILIKE ? OR student_number ILIKE ? OR email ILIKE ? OR country ILIKE ?)", `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`);
  if (f.group) add("grp = ?", f.group);
  if (f.caseStatus) add("case_status = ?", f.caseStatus);
  if (f.nationality) add("country_code = ?", f.nationality.toUpperCase());
  if (f.feeExempt) where.push("fee_exempt");
  if (f.docsIncomplete) where.push("approved < required");

  const pageSize = Math.min(Math.max(f.pageSize ?? 25, 1), 100);
  const page = Math.max(f.page ?? 1, 1);
  const order = SORTS[f.sort ?? "days"] ?? SORTS.days;
  const dir = f.desc ? order.replace(/ASC NULLS LAST/, "DESC NULLS LAST").replace(/^(full_name|country)/, "$1 DESC") : order;
  params.push(pageSize, (page - 1) * pageSize);
  const { rows } = await exec(
    `WITH base AS (${BASE})
     SELECT *, count(*) OVER ()::int AS total FROM base
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY ${dir}, id LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  let total = rows.length ? Number(rows[0].total) : 0;
  if (!rows.length && page > 1) total = (await listStudents(exec, { ...f, page: 1 })).total;
  return { rows: rows.map(toRow), total };
}

export type Overview = {
  runway: Record<RunwayGroup, number>;
  photosWaiting: number;
  oldestWaitingSince: string | null;
  urgentNoCase: number;
  emailsToday: { sent: number; cap: number };
  pipeline: Record<"not_started" | "documents_pending" | "under_review" | "ready" | "submitted", number>;
  overstay: { students: number; penaltyUsd: number; longest: { name: string; days: number } | null };
};

/** The numbers under the expiry runway (FR-27). */
export async function overviewData(exec: Exec, cap: number): Promise<Overview> {
  const runway: Record<RunwayGroup, number> = { expired: 0, d0_30: 0, d31_60: 0, d61_90: 0, over90: 0, no_record: 0 };
  const groups = await exec(`WITH base AS (${BASE}) SELECT grp, count(*)::int AS n FROM base GROUP BY grp`);
  for (const g of groups.rows) runway[g.grp as RunwayGroup] = Number(g.n);
  const r = (
    await exec(
      `SELECT (SELECT count(*) FROM documents d JOIN students s ON s.id = d.student_id WHERE d.status = 'uploaded' AND s.is_active)::int AS waiting,
              (SELECT min(d.uploaded_at) FROM documents d JOIN students s ON s.id = d.student_id WHERE d.status = 'uploaded' AND s.is_active) AS oldest,
              (SELECT count(*) FROM student_status WHERE validity = 'urgent' AND case_status = 'not_started')::int AS urgent_no_case,
              (SELECT count(*) FROM email_outbox WHERE status = 'sent'
                  AND sent_at >= (date_trunc('day', now() AT TIME ZONE 'Africa/Kampala') AT TIME ZONE 'Africa/Kampala'))::int AS sent_today`,
    )
  ).rows[0];
  const pipeline: Overview["pipeline"] = { not_started: 0, documents_pending: 0, under_review: 0, ready: 0, submitted: 0 };
  for (const c of (await exec(`SELECT case_status, count(*)::int AS n FROM student_status GROUP BY case_status`)).rows) {
    if (String(c.case_status) in pipeline) pipeline[c.case_status as keyof typeof pipeline] = Number(c.n);
  }
  const over = (
    await exec(
      `SELECT count(*)::int AS n, COALESCE(sum(st.overstay_days), 0)::int AS days,
              (SELECT s2.full_name FROM student_status x JOIN students s2 ON s2.id = x.student_id
                WHERE x.validity = 'expired' ORDER BY x.overstay_days DESC, s2.full_name LIMIT 1) AS longest_name,
              max(st.overstay_days)::int AS longest_days
         FROM student_status st WHERE st.validity = 'expired'`,
    )
  ).rows[0];
  return {
    pipeline,
    overstay: {
      students: Number(over.n),
      penaltyUsd: Number(over.days) * PENALTY_USD_PER_DAY,
      longest: over.longest_name == null ? null : { name: String(over.longest_name), days: Number(over.longest_days) },
    },
    runway,
    photosWaiting: Number(r.waiting),
    oldestWaitingSince: r.oldest == null ? null : new Date(r.oldest as string).toISOString(),
    urgentNoCase: Number(r.urgent_no_case),
    emailsToday: { sent: Number(r.sent_today), cap },
  };
}

export type ActionItem = StudentRow & { reasons: string[] };

/** Students the office must act on now, most urgent first (FR-32). */
export async function actionNeededList(exec: Exec): Promise<ActionItem[]> {
  const { rows } = await exec(
    `WITH base AS (${BASE})
     SELECT b.*, (SELECT floor(extract(epoch FROM now() - min(d.reviewed_at)) / 86400)::int FROM documents d
                   WHERE d.student_id = b.id AND d.status = 'rejected') AS rejected_days
       FROM base b ORDER BY b.days_left ASC NULLS LAST, b.full_name`,
  );
  return rows
    .map((r) => {
      const row = toRow(r);
      const reasons = actionNeeded({
        validity: row.validity,
        daysLeft: row.daysLeft,
        caseStatus: row.caseStatus,
        passportWarning: row.passportWarning,
        oldestRejectionDays: r.rejected_days == null ? null : Number(r.rejected_days),
      });
      return { ...row, reasons };
    })
    .filter((a) => a.reasons.length);
}

export type CalendarDay = { date: string; students: { id: string; name: string; country: string; validity: Validity }[] };

/** Every current pass ending in one month, grouped by day. */
export async function expiriesInMonth(exec: Exec, month: string): Promise<CalendarDay[]> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const { rows } = await exec(
    `WITH base AS (${BASE})
     SELECT id, full_name, country, validity, expiry FROM base
      WHERE expiry >= $1 AND expiry < to_char(($1::date + interval '1 month'), 'YYYY-MM-DD')
      ORDER BY expiry, full_name`,
    [`${month}-01`],
  );
  const days = new Map<string, CalendarDay>();
  for (const r of rows) {
    const date = String(r.expiry);
    if (!days.has(date)) days.set(date, { date, students: [] });
    days.get(date)!.students.push({ id: String(r.id), name: String(r.full_name), country: String(r.country), validity: r.validity as Validity });
  }
  return [...days.values()];
}

export type HistoryEntry = { at: string; actor: string; action: string; meta: Record<string, unknown> | null };
export type StudentDetail = StudentRow & {
  faculty: string | null;
  intake: string | null;
  isContinuing: boolean;
  phone: string | null;
  passportExpiry: string | null;
  verification: string;
  passes: PassRecord[];
  case: OpenCase | null;
  documents: ChecklistItem[];
  notes: Note[];
  reminders: { at: string; template: string; status: string }[];
  history: HistoryEntry[];
};

/** Everything about one student for the detail page (FR-31). Never includes the passport number. */
export async function studentDetail(exec: Exec, id: string): Promise<StudentDetail | null> {
  if (!UUID.test(id)) return null;
  const r = (
    await exec(
      `WITH base AS (${BASE})
       SELECT b.*, s.faculty, s.intake, s.is_continuing, s.phone, to_char(s.passport_expiry, 'YYYY-MM-DD') AS passport_expiry, s.verification
         FROM base b JOIN students s ON s.id = b.id WHERE b.id = $1`,
      [id],
    )
  ).rows[0];
  if (!r) return null;
  const [passes, open, docs, notes] = await Promise.all([passHistory(id, exec), currentCase(id, exec), listDocuments(id, exec), listNotes(id, exec)]);
  const row = toRow(r);
  const reminders = (
    await exec(`SELECT created_at, template, status FROM email_outbox WHERE to_email = $1 ORDER BY created_at DESC LIMIT 50`, [row.email])
  ).rows.map((m) => ({ at: new Date(m.created_at as string).toISOString(), template: String(m.template), status: String(m.status) }));
  const history = (
    await exec(
      `SELECT a.at, a.action, a.meta, COALESCE(u.name, 'Visa Desk') AS actor FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
        WHERE a.entity_id = $1
           OR a.entity_id IN (SELECT id FROM documents WHERE student_id = $1)
           OR a.entity_id IN (SELECT id FROM pass_records WHERE student_id = $1)
           OR a.entity_id IN (SELECT id FROM renewal_cases WHERE student_id = $1)
           OR a.entity_id IN (SELECT id FROM notes WHERE student_id = $1)
        ORDER BY a.at DESC, a.id DESC LIMIT 100`,
      [id],
    )
  ).rows.map((h) => ({ at: new Date(h.at as string).toISOString(), actor: String(h.actor), action: String(h.action), meta: (h.meta as Record<string, unknown> | null) ?? null }));
  return {
    ...row,
    faculty: r.faculty == null ? null : String(r.faculty),
    intake: r.intake == null ? null : String(r.intake),
    isContinuing: Boolean(r.is_continuing),
    phone: r.phone == null ? null : String(r.phone),
    passportExpiry: r.passport_expiry == null ? null : String(r.passport_expiry),
    verification: String(r.verification),
    passes,
    case: open,
    documents: checklist(requiredSlots(Boolean(r.is_continuing)), docs),
    notes,
    reminders,
    history,
  };
}

/** Manual reminders to selected students (FR-25), sent as priority 2 after events. */
export async function sendReminders(actor: AppUser, studentIds: string[], exec: Exec): Promise<{ ok: true; sent: number } | { ok: false; error: string }> {
  if (!isStaffWriter(actor)) return STAFF_ONLY;
  const ids = [...new Set(studentIds.filter((s) => UUID.test(s)))].slice(0, 500);
  if (!ids.length) return { ok: false, error: "Select at least one student." };
  const { rows } = await exec(`WITH base AS (${BASE}) SELECT * FROM base WHERE id = ANY($1::uuid[])`, [ids]);
  for (const r of rows) {
    const row = toRow(r);
    await enqueue(exec, {
      to: row.email,
      priority: 2,
      template: "reminder",
      data: { name: row.name.split(/\s+/)[0], status: reminderStatus(row.expiry, row.daysLeft) },
    });
  }
  await audit({ actorId: actor.id, action: "reminder.send", entity: "students", meta: { count: rows.length } }, exec);
  return { ok: true, sent: rows.length };
}
