import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../db/harness";
import { doc, people } from "../helpers/people";
import { seed } from "@/db/seed";
import { resolveAppUser } from "@/server/auth/resolve";
import { deleteStudentAccount } from "@/server/student/account";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});
afterEach(async () => {
  await db.close();
});

test("a student deletes their account: their record, photos and queued email go; the audit log stays", async () => {
  const { officer, student, studentId } = await people(exec);
  await doc(exec, studentId, "passport_data");
  await doc(exec, studentId, "student_id", "approved");
  await exec("insert into notes (student_id, author_id, body) values ($1, $2, 'Called her')", [studentId, officer.id]);
  await exec(
    "insert into email_outbox (to_email, template, data, priority) values ($1, 'reminder', '{}', 2)",
    [student.email],
  );
  const del = vi.fn(async () => undefined);

  expect(await deleteStudentAccount(student, { exec, storage: { delete: del } })).toEqual({ ok: true });

  expect(del).toHaveBeenCalledTimes(2);
  for (const t of ["students", "documents", "notes", "email_outbox"]) {
    expect((await exec(`select count(*)::int as n from ${t}`)).rows[0].n, t).toBe(0);
  }
  const u = (await exec("select name, email::text as email, is_active from users where id = $1", [student.id])).rows[0];
  expect(u).toEqual({ name: "Deleted student", email: `deleted-${student.id}@deleted.invalid`, is_active: false });
  const logged = (await exec("select action from audit_log where actor_id = $1", [student.id])).rows.map((r) => r.action);
  expect(logged).toContain("student.account_delete");
});

test("signing in again with the same email starts a new, empty account", async () => {
  const { student } = await people(exec);
  await deleteStudentAccount(student, { exec, storage: { delete: async () => undefined } });

  const again = await resolveAppUser({ authUserId: "a", email: student.email, name: "Amani" }, { exec });
  expect(again).toMatchObject({ role: "student", email: student.email });
  expect("id" in again && again.id).not.toBe(student.id);
});

test("staff cannot use it", async () => {
  const { officer } = await people(exec);
  expect(await deleteStudentAccount(officer, { exec, storage: { delete: async () => undefined } })).toMatchObject({ ok: false });
});
