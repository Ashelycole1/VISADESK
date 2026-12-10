import type { AppUser } from "@/server/auth/resolve";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** An officer, and a student with a profile, for server tests. */
export async function people(exec: Exec, opts: { continuing?: boolean; passportExpiry?: string } = {}) {
  const o = await exec("insert into users (auth_user_id, email, role, name) values ('o', 'grace@cavendish.ac.ug', 'officer', 'Grace') returning id");
  const officer: AppUser = { id: String(o.rows[0].id), email: "grace@cavendish.ac.ug", name: "Grace", role: "officer" };
  const u = await exec("insert into users (auth_user_id, email, role, name) values ('a', 'amani@students.cavendish.ac.ug', 'student', 'Amani') returning id");
  const student: AppUser = { id: String(u.rows[0].id), email: "amani@students.cavendish.ac.ug", name: "Amani", role: "student" };
  const s = await exec(
    `insert into students (user_id, student_number, full_name, email, nationality_code, is_continuing, passport_expiry)
     values ($1, 'CU1', 'Amani Wanjiru', 'amani@students.cavendish.ac.ug', 'KE', $2, $3) returning id`,
    [student.id, opts.continuing ?? false, opts.passportExpiry ?? null],
  );
  return { officer, student, studentId: String(s.rows[0].id) };
}

let n = 0;
/** Inserts a document row directly, as if uploaded and confirmed. */
export async function doc(exec: Exec, studentId: string, docType: string, status = "uploaded", page = 1) {
  const { rows } = await exec(
    `insert into documents (student_id, doc_type, page, version, storage_key, size_bytes, width, height, sha256, status)
     values ($1, $2, $3, 1, $4, 1000, 1600, 1200, $5, $6) returning id`,
    [studentId, docType, page, `h${n++}-${Math.random()}`, "a".repeat(64), status],
  );
  return String(rows[0].id);
}

/** Every photo a new student must send. */
export const ALL_SLOTS: [string, number][] = [
  ["visa_page", 1],
  ["passport_data", 1],
  ["student_id", 1],
  ["proof_of_registration", 1],
  ["admission_letter", 1],
  ["admission_letter", 2],
  ["fees_statement", 1],
];
