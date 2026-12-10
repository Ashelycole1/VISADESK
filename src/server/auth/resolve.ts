import type { Role } from "@/db/schema";
import { isAllowedEmail } from "./domains";

export type AppUser = { id: string; email: string; name: string; role: Role };
export type AuthIdentity = { authUserId: string; email: string; name: string };
export type Refusal = { refuse: "domain" | "inactive" };

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export type ResolveDeps = { exec: Exec };

const DEFAULT_DOMAINS = ["cavendish.ac.ug"];

async function allowedDomains(exec: Exec): Promise<string[]> {
  const { rows } = await exec("SELECT value FROM settings WHERE key = 'allowed_domains'");
  const value = rows[0]?.value;
  return Array.isArray(value) ? (value as string[]) : DEFAULT_DOMAINS;
}

/**
 * Maps a signed-in identity to the app's own user and role.
 * Staff are pre-created by an admin and matched by email, on any domain (the admin vouched for them);
 * anyone else must be on an allowed domain and becomes a student.
 * Refusals create nothing.
 */
export async function resolveAppUser(s: AuthIdentity, { exec }: ResolveDeps): Promise<AppUser | Refusal> {
  const email = s.email.trim().toLowerCase();
  const { rows } = await exec(
    "SELECT id, email::text AS email, name, role, is_active, auth_user_id FROM users WHERE email = $1",
    [email],
  );
  const found = rows[0];
  const isStaff = found && found.role !== "student";
  if (!isStaff && !isAllowedEmail(email, await allowedDomains(exec))) return { refuse: "domain" };
  if (found) {
    if (!found.is_active) return { refuse: "inactive" };
    if (found.auth_user_id !== s.authUserId) {
      await exec("UPDATE users SET auth_user_id = $1 WHERE id = $2", [s.authUserId, found.id]);
    }
    return { id: String(found.id), email: String(found.email), name: String(found.name), role: found.role as Role };
  }

  const inserted = await exec(
    `INSERT INTO users (auth_user_id, email, role, name) VALUES ($1, $2, 'student', $3)
     ON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id
     RETURNING id, email::text AS email, name, role`,
    [s.authUserId, email, s.name.trim() || email],
  );
  const row = inserted.rows[0];
  return { id: String(row.id), email: String(row.email), name: String(row.name), role: row.role as Role };
}
