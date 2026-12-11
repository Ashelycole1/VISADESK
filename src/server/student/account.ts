import { audit } from "@/server/audit/audit";
import type { AppUser } from "@/server/auth/resolve";
import type { Storage } from "@/server/documents/uploads";

type Exec = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
type Deps = { exec: Exec; storage: Pick<Storage, "delete"> };

/**
 * A student deletes their own account. Their record goes, and with it (by cascade) their passes,
 * renewals, photos, reminders and office notes; the photo files go from the bucket. The audit log
 * cannot be changed, so the user row stays for it but loses the name and email and can never sign in.
 * Signing in again with the same email starts a new, empty account.
 */
export async function deleteStudentAccount(user: AppUser, { exec, storage }: Deps): Promise<{ ok: true } | { ok: false; error: string }> {
  if (user.role !== "student") return { ok: false, error: "Only students can delete their own account here." };

  const student = (await exec("SELECT id, email::text AS email, photo_key FROM students WHERE user_id = $1", [user.id])).rows[0];
  let photos: string[] = [];
  if (student) {
    photos = (await exec("SELECT storage_key FROM documents WHERE student_id = $1", [student.id])).rows.map((r) => String(r.storage_key));
    if (student.photo_key) photos.push(String(student.photo_key));
    await exec("DELETE FROM email_outbox WHERE status = 'queued' AND to_email = $1", [student.email]);
    await exec("DELETE FROM students WHERE id = $1", [student.id]);
  }
  await exec("DELETE FROM email_outbox WHERE status = 'queued' AND to_email = $1", [user.email]);
  await exec(
    `UPDATE users SET is_active = false, name = 'Deleted student',
            email = 'deleted-' || id || '@deleted.invalid', auth_user_id = 'deleted:' || id
      WHERE id = $1`,
    [user.id],
  );
  await audit({ actorId: user.id, action: "student.account_delete", entity: "users", entityId: user.id, meta: { photos: photos.length } }, exec);

  // Files last: if one fails to go, the record is already gone and the file is unreachable.
  await Promise.allSettled(photos.map((key) => storage.delete(key)));
  return { ok: true };
}
