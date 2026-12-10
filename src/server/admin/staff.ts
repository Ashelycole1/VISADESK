import { audit } from "@/server/audit/audit";
import { DEFAULT_ALLOWED_DOMAINS, isAllowedEmail } from "@/server/auth/domains";
import type { AppUser } from "@/server/auth/resolve";
import type { Role } from "@/server/auth/route";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type StaffRole = "officer" | "admin" | "auditor";
const STAFF_ROLES: StaffRole[] = ["officer", "admin", "auditor"];

export type StaffMember = {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  isActive: boolean;
  hasSignedIn: boolean;
};

export type SignInProblem = {
  email: string;
  reason: "domain" | "inactive" | "awaiting_verification";
  at: string;
  count: number;
  /** Set for "awaiting_verification": the student to confirm. */
  studentId: string | null;
  /** Set for "inactive" when the account exists: the user to switch back on. */
  userId: string | null;
};

function mustBeAdmin(actor: AppUser) {
  if (actor.role !== "admin") throw new Error("Only a system admin can do this");
}

async function allowedDomains(exec: Exec): Promise<string[]> {
  const { rows } = await exec("SELECT value FROM settings WHERE key = 'allowed_domains'");
  return (rows[0]?.value as string[] | undefined) ?? DEFAULT_ALLOWED_DOMAINS;
}

/** Every staff account, admins first, then by name. */
export async function listStaff(exec: Exec): Promise<StaffMember[]> {
  const { rows } = await exec(
    `SELECT id, email::text AS email, name, role, is_active, auth_user_id NOT LIKE 'pending:%' AS has_signed_in
       FROM users WHERE role <> 'student'
      ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'officer' THEN 1 ELSE 2 END, name`,
  );
  return rows.map((r) => ({
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    role: r.role as StaffRole,
    isActive: Boolean(r.is_active),
    hasSignedIn: Boolean(r.has_signed_in),
  }));
}

/** Adds a staff account before the person's first sign-in. */
export async function createStaff(
  actor: AppUser,
  input: { email: string; name: string; role: StaffRole },
  exec: Exec,
  opts: { anyDomain?: boolean } = {},
): Promise<{ id: string }> {
  mustBeAdmin(actor);
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!email || !name) throw new Error("Enter the person's name and email");
  if (!STAFF_ROLES.includes(input.role)) throw new Error("Choose officer, admin or auditor");
  if (!opts.anyDomain && !isAllowedEmail(email, await allowedDomains(exec))) throw new Error("Use a Cavendish email address");
  if ((await exec("SELECT 1 FROM users WHERE email = $1", [email])).rows.length) throw new Error("That email already has an account");
  const { rows } = await exec("INSERT INTO users (auth_user_id, email, role, name) VALUES ($1, $2, $3, $4) RETURNING id", [
    `pending:${email}`,
    email,
    input.role,
    name,
  ]);
  const id = String(rows[0].id);
  await audit({ actorId: actor.id, action: "staff.create", entity: "users", entityId: id, meta: { role: input.role } }, exec);
  return { id };
}

async function currentStaff(userId: string, exec: Exec) {
  const row = (await exec("SELECT role, is_active FROM users WHERE id = $1 AND role <> 'student'", [userId])).rows[0];
  if (!row) throw new Error("That staff account no longer exists");
  return { role: row.role as StaffRole, isActive: Boolean(row.is_active) };
}

export async function setRole(actor: AppUser, userId: string, role: Role, exec: Exec): Promise<void> {
  mustBeAdmin(actor);
  if (!STAFF_ROLES.includes(role as StaffRole)) throw new Error("Choose officer, admin or auditor");
  if (userId === actor.id && role !== "admin") throw new Error("You cannot remove your own admin access");
  const before = await currentStaff(userId, exec);
  if (before.role === role) return;
  await exec("UPDATE users SET role = $1 WHERE id = $2", [role, userId]);
  await audit({ actorId: actor.id, action: "staff.role", entity: "users", entityId: userId, meta: { from: before.role, to: role } }, exec);
}

export async function setActive(actor: AppUser, userId: string, active: boolean, exec: Exec): Promise<void> {
  mustBeAdmin(actor);
  if (userId === actor.id && !active) throw new Error("You cannot remove your own admin access");
  const before = (await exec("SELECT is_active FROM users WHERE id = $1", [userId])).rows[0];
  if (!before) throw new Error("That account no longer exists");
  if (Boolean(before.is_active) === active) return;
  await exec("UPDATE users SET is_active = $1 WHERE id = $2", [active, userId]);
  await audit({ actorId: actor.id, action: "staff.active", entity: "users", entityId: userId, meta: { from: !active, to: active } }, exec);
}

/** Confirms a student's identity and student number. */
export async function verifyStudent(actor: AppUser, studentId: string, exec: Exec): Promise<void> {
  mustBeAdmin(actor);
  const row = (await exec("SELECT verification FROM students WHERE id = $1", [studentId])).rows[0];
  if (!row) throw new Error("That student record no longer exists");
  if (row.verification === "verified") return;
  await exec("UPDATE students SET verification = 'verified' WHERE id = $1", [studentId]);
  await audit(
    { actorId: actor.id, action: "student.verify", entity: "students", entityId: studentId, meta: { from: "pending", to: "verified" } },
    exec,
  );
}

/**
 * Refused sign-ins in the last `days` days (grouped by email and reason), plus students waiting for the
 * office to confirm them. Newest first.
 */
export async function signInProblems(exec: Exec, days = 14): Promise<SignInProblem[]> {
  const { rows } = await exec(
    `SELECT a.meta->>'email' AS email, a.meta->>'reason' AS reason, max(a.at) AS at, count(*)::int AS count,
            NULL::text AS student_id, max(u.id::text) AS user_id
       FROM audit_log a
       LEFT JOIN users u ON u.email = (a.meta->>'email')::citext AND a.meta->>'reason' = 'inactive' AND NOT u.is_active
      WHERE a.action = 'auth.refused' AND a.at > now() - make_interval(days => $1)
      GROUP BY 1, 2
     UNION ALL
     SELECT s.email::text, 'awaiting_verification', s.created_at, 1, s.id::text, NULL
       FROM students s
      WHERE s.verification = 'pending' AND s.is_active
      ORDER BY at DESC`,
    [days],
  );
  return rows.map((r) => ({
    email: String(r.email),
    reason: r.reason as SignInProblem["reason"],
    at: new Date(r.at as string).toISOString(),
    count: Number(r.count),
    studentId: r.student_id == null ? null : String(r.student_id),
    userId: r.user_id == null ? null : String(r.user_id),
  }));
}

export type Account = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  lastSignIn: string | null;
  hasProfile: boolean;
  studentId: string | null;
  studentName: string | null;
  studentNumber: string | null;
  verification: string | null;
};

/** Every account in the system, students and staff, newest first, for admins. */
export async function listAccounts(
  exec: Exec,
  f: { q?: string; kind?: "students" | "staff"; page?: number; pageSize?: number },
): Promise<{ rows: Account[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.kind === "students") where.push("u.role = 'student'");
  if (f.kind === "staff") where.push("u.role <> 'student'");
  const q = f.q?.trim();
  if (q) {
    params.push(`%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`);
    where.push(`(u.name ILIKE $1 OR u.email ILIKE $1 OR s.full_name ILIKE $1 OR s.student_number ILIKE $1)`);
  }
  const size = Math.min(Math.max(f.pageSize ?? 50, 1), 200);
  const page = Math.max(f.page ?? 1, 1);
  params.push(size, (page - 1) * size);
  const { rows } = await exec(
    `SELECT u.id, u.email::text AS email, u.name, u.role, u.is_active, u.created_at,
            (SELECT max(a.at) FROM audit_log a WHERE a.actor_id = u.id AND a.action = 'auth.signin') AS last_sign_in,
            s.id AS student_id, s.full_name, s.student_number, s.verification,
            count(*) OVER ()::int AS total
       FROM users u LEFT JOIN students s ON s.user_id = u.id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY u.created_at DESC, u.id
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return {
    total: rows.length ? Number(rows[0].total) : 0,
    rows: rows.map((r) => ({
      id: String(r.id),
      email: String(r.email),
      name: String(r.name),
      role: r.role as Role,
      isActive: Boolean(r.is_active),
      createdAt: new Date(r.created_at as string).toISOString(),
      lastSignIn: r.last_sign_in == null ? null : new Date(r.last_sign_in as string).toISOString(),
      hasProfile: r.student_id != null,
      studentId: r.student_id == null ? null : String(r.student_id),
      studentName: r.full_name == null ? null : String(r.full_name),
      studentNumber: r.student_number == null ? null : String(r.student_number),
      verification: r.verification == null ? null : String(r.verification),
    })),
  };
}
