import type { AppUser } from "@/server/auth/resolve";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type AuditEntry = {
  actorId: string | null;
  /** `noun.verb`: auth.signin, document.view, pass.edit ... */
  action: string;
  entity?: string;
  entityId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
};

const SENSITIVE = new Set(["passport_number", "passportnumber", "token", "image"]);

/** Appends one row to the audit log. The table refuses updates and deletes. */
export async function audit(e: AuditEntry, exec: Exec): Promise<void> {
  if (e.meta && Object.keys(e.meta).some((k) => SENSITIVE.has(k.toLowerCase()))) {
    throw new Error("audit meta must not contain sensitive fields");
  }
  await exec("INSERT INTO audit_log (actor_id, action, entity, entity_id, meta, ip) VALUES ($1, $2, $3, $4, $5, $6)", [
    e.actorId,
    e.action,
    e.entity ?? null,
    e.entityId ?? null,
    e.meta ? JSON.stringify(e.meta) : null,
    e.ip ?? null,
  ]);
}

/** Logs a staff sign-in once per session. Student sign-ins are not logged. */
export async function recordSignIn(user: AppUser, sessionId: string, exec: Exec): Promise<void> {
  if (user.role === "student") return;
  const { rows } = await exec(
    "SELECT 1 FROM audit_log WHERE action = 'auth.signin' AND actor_id = $1 AND meta->>'session' = $2 LIMIT 1",
    [user.id, sessionId],
  );
  if (rows.length) return;
  await audit({ actorId: user.id, action: "auth.signin", meta: { session: sessionId } }, exec);
}

/** Logs a refused sign-in so the admin can see it under "Sign-in problems". */
export async function recordRefusal(email: string, reason: "domain" | "inactive", exec: Exec): Promise<void> {
  await audit({ actorId: null, action: "auth.refused", meta: { email: email.trim().toLowerCase(), reason } }, exec);
}

export type AuditView = {
  id: string;
  at: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  meta: Record<string, unknown> | null;
};

/** The most recent audit entries, newest first, with who did them. */
export async function listAudit(exec: Exec, limit = 200): Promise<AuditView[]> {
  const { rows } = await exec(
    `SELECT a.id, a.at, a.action, a.meta, u.name AS actor_name, u.email::text AS actor_email
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.id DESC LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: String(r.id),
    at: new Date(r.at as string).toISOString(),
    action: String(r.action),
    actorName: r.actor_name == null ? null : String(r.actor_name),
    actorEmail: r.actor_email == null ? null : String(r.actor_email),
    meta: (r.meta as Record<string, unknown> | null) ?? null,
  }));
}
