import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { listAccounts } from "@/server/admin/staff";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  const { student } = await people(exec, {}); // officer + Amani Wanjiru with a profile
  await exec("insert into audit_log (actor_id, action) values ($1, 'auth.signin')", [student.id]);
  await exec("insert into users (auth_user_id, email, role, name) values ('n', 'new.person@students.cavendish.ac.ug', 'student', 'New Person')");
});
afterEach(async () => {
  await db.close();
});

test("everyone registered, students and staff, newest first, with sign-in and profile facts", async () => {
  const { rows, total } = await listAccounts(exec, {});
  expect(total).toBe(3);
  const amani = rows.find((r) => r.email === "amani@students.cavendish.ac.ug")!;
  expect(amani).toMatchObject({ role: "student", hasProfile: true, studentName: "Amani Wanjiru", isActive: true });
  expect(amani.studentId).toEqual(expect.any(String));
  expect(amani.lastSignIn).toEqual(expect.any(String));
  expect(rows.find((r) => r.email.startsWith("new.person"))).toMatchObject({ hasProfile: false, studentId: null, lastSignIn: null });
});

test("filter to students or staff, and search by name or email", async () => {
  expect((await listAccounts(exec, { kind: "students" })).total).toBe(2);
  expect((await listAccounts(exec, { kind: "staff" })).total).toBe(1);
  expect((await listAccounts(exec, { q: "wanjiru" })).rows.map((r) => r.email)).toEqual(["amani@students.cavendish.ac.ug"]);
  expect((await listAccounts(exec, { q: "new.person" })).total).toBe(1);
});
