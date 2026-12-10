import { caseLabel } from "@/domain/cases/rules";
import { PENALTY_USD_PER_DAY } from "@/domain/policy";
import { kampalaToday, passStatus, validityLabel } from "@/domain/status/rules";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type Report = {
  students: number;
  validPass: number;
  validPercent: number;
  noRecord: number;
  overstaying: { students: number; days: number; penaltyUsd: number };
  ending: { d30: number; d60: number; d90: number };
  renewedLast90: number;
  withImmigration: number;
  review: { decided: number; approved: number; rejected: number; averageHours: number | null };
  rejectReasons: { reason: string; count: number }[];
  byCountry: { country: string; students: number; valid: number; expired: number }[];
};

/** The figures for the monthly report to university management (PRD success measures). */
export async function reportData(exec: Exec): Promise<Report> {
  const s = (
    await exec(`SELECT count(*)::int AS students,
      count(*) FILTER (WHERE validity IN ('valid','watch','urgent'))::int AS valid,
      count(*) FILTER (WHERE validity = 'no_record')::int AS no_record,
      count(*) FILTER (WHERE validity = 'expired')::int AS expired,
      COALESCE(sum(overstay_days), 0)::int AS overstay_days,
      count(*) FILTER (WHERE days_left BETWEEN 0 AND 30)::int AS d30,
      count(*) FILTER (WHERE days_left BETWEEN 0 AND 60)::int AS d60,
      count(*) FILTER (WHERE days_left BETWEEN 0 AND 90)::int AS d90,
      count(*) FILTER (WHERE case_status = 'submitted')::int AS submitted
      FROM student_status`)
  ).rows[0];
  const renewed = (await exec(`SELECT count(*)::int AS n FROM renewal_cases WHERE status = 'renewed' AND closed_at > now() - interval '90 days'`)).rows[0];
  const review = (
    await exec(`SELECT count(*)::int AS decided,
      count(*) FILTER (WHERE status = 'approved')::int AS approved,
      count(*) FILTER (WHERE status = 'rejected')::int AS rejected,
      round(avg(extract(epoch FROM reviewed_at - uploaded_at)) / 3600)::int AS hours
      FROM documents WHERE status IN ('approved','rejected') AND reviewed_at > now() - interval '30 days'`)
  ).rows[0];
  const reasons = await exec(`SELECT r AS reason, count(*)::int AS n FROM documents, unnest(reject_reasons) r
      WHERE status = 'rejected' AND reviewed_at > now() - interval '30 days' GROUP BY r ORDER BY n DESC, r`);
  const countries = await exec(`SELECT c.name, count(*)::int AS students,
      count(*) FILTER (WHERE st.validity IN ('valid','watch','urgent'))::int AS valid,
      count(*) FILTER (WHERE st.validity = 'expired')::int AS expired
      FROM student_status st JOIN students x ON x.id = st.student_id JOIN countries c ON c.code = x.nationality_code
      GROUP BY c.name ORDER BY students DESC, c.name`);
  const students = Number(s.students);
  return {
    students,
    validPass: Number(s.valid),
    validPercent: students ? Math.round((Number(s.valid) / students) * 1000) / 10 : 0,
    noRecord: Number(s.no_record),
    overstaying: { students: Number(s.expired), days: Number(s.overstay_days), penaltyUsd: Number(s.overstay_days) * PENALTY_USD_PER_DAY },
    ending: { d30: Number(s.d30), d60: Number(s.d60), d90: Number(s.d90) },
    renewedLast90: Number(renewed.n),
    withImmigration: Number(s.submitted),
    review: {
      decided: Number(review.decided),
      approved: Number(review.approved),
      rejected: Number(review.rejected),
      averageHours: review.hours == null ? null : Number(review.hours),
    },
    rejectReasons: reasons.rows.map((r) => ({ reason: String(r.reason), count: Number(r.n) })),
    byCountry: countries.rows.map((r) => ({ country: String(r.name), students: Number(r.students), valid: Number(r.valid), expired: Number(r.expired) })),
  };
}

export type ExportKind = "expiring" | "expired" | "all";
export const EXPORTS: Record<ExportKind, string> = {
  expiring: "Passes ending in the next 90 days",
  expired: "Overstaying students",
  all: "Every student",
};

/** Rows for a CSV download. Never includes passport numbers (TECHNICAL-DESIGN section 12). */
export async function exportStudents(exec: Exec, kind: ExportKind): Promise<Record<string, string>[]> {
  const where = kind === "expiring" ? "WHERE st.days_left BETWEEN 0 AND 90" : kind === "expired" ? "WHERE st.validity = 'expired'" : "";
  const { rows } = await exec(
    `SELECT x.full_name, x.student_number, x.email::text AS email, c.name AS country, to_char(st.expiry_date, 'YYYY-MM-DD') AS expiry,
            st.days_left, st.case_status, COALESCE(p.expiry_verified, false) AS verified
       FROM student_status st JOIN students x ON x.id = st.student_id JOIN countries c ON c.code = x.nationality_code
       LEFT JOIN pass_records p ON p.id = st.pass_id
       ${where} ORDER BY st.days_left ASC NULLS LAST, x.full_name`,
  );
  const today = kampalaToday();
  return rows.map((r) => ({
    Name: String(r.full_name),
    "Student number": String(r.student_number),
    Email: String(r.email),
    Nationality: String(r.country),
    "Pass ends": r.expiry == null ? "" : String(r.expiry),
    "Days left": r.days_left == null ? "" : String(r.days_left),
    Status: validityLabel(passStatus(r.expiry == null ? null : String(r.expiry), today)),
    Renewal: caseLabel(String(r.case_status)),
    "Pass verified": r.verified ? "Yes" : "No",
  }));
}

/** RFC 4180 CSV; cells that a spreadsheet would run as a formula are prefixed with a quote. */
export function toCsv(rows: Record<string, string>[]): string {
  if (!rows.length) return "";
  const cell = (v: string) => {
    const safe = /^([=+@\t\r]|-(?!\d))/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const keys = Object.keys(rows[0]);
  return [keys.map(cell).join(","), ...rows.map((r) => keys.map((k) => cell(r[k] ?? "")).join(","))].join("\r\n") + "\r\n";
}
