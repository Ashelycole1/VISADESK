import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { recordRefusal } from "@/server/audit/audit";
import { createStaff, listStaff, setActive, setRole, signInProblems, verifyStudent } from "@/server/admin/staff";
import type { AppUser } from "@/server/auth/resolve";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

afterEach(async () => {
  await db.close();
});

let admin: AppUser;
let officer: AppUser;
const addUser = async (email: string, role: string, name = "Someone") => {
  const { rows } = await exec("insert into users (auth_user_id, email, role, name) values ($1, $2, $3, $4) returning id", [
    "auth-" + email,
    email,
    role,
    name,
  ]);
  return { id: String(rows[0].id), email, name, role } as AppUser;
};

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  admin = await addUser("dean@cavendish.ac.ug", "admin", "Dean");
  officer = await addUser("grace@cavendish.ac.ug", "officer", "Grace");
});

const auditRows = async (action: string) =>
  (await exec("select actor_id, entity_id, meta from audit_log where action = $1", [action])).rows;

test("only an admin can manage people", async () => {
  const msg = "Only a system admin can do this";
  await expect(createStaff(officer, { email: "x@cavendish.ac.ug", name: "X", role: "officer" }, exec)).rejects.toThrow(msg);
  await expect(setRole(officer, admin.id, "officer", exec)).rejects.toThrow(msg);
  await expect(setActive(officer, admin.id, false, exec)).rejects.toThrow(msg);
  await expect(verifyStudent(officer, "00000000-0000-0000-0000-000000000000", exec)).rejects.toThrow(msg);
});

test("an admin adds a staff member, who waits to sign in", async () => {
  const { id } = await createStaff(admin, { email: " New.Officer@Cavendish.ac.ug ", name: "New Officer", role: "officer" }, exec);
  const staff = await listStaff(exec);
  expect(staff.find((s) => s.id === id)).toMatchObject({
    email: "new.officer@cavendish.ac.ug",
    name: "New Officer",
    role: "officer",
    isActive: true,
    hasSignedIn: false,
  });
  expect(await auditRows("staff.create")).toEqual([{ actor_id: admin.id, entity_id: id, meta: { role: "officer" } }]);
});

test("a personal email and a duplicate email are refused", async () => {
  await expect(createStaff(admin, { email: "x@gmail.com", name: "X", role: "officer" }, exec)).rejects.toThrow(
    "Use a Cavendish email address",
  );
  await expect(createStaff(admin, { email: "grace@cavendish.ac.ug", name: "G", role: "auditor" }, exec)).rejects.toThrow(
    "That email already has an account",
  );
});

test("the bootstrap script may add an admin outside the university domain", async () => {
  await expect(createStaff(admin, { email: "ops@example.com", name: "Ops", role: "admin" }, exec, { anyDomain: true })).resolves.toHaveProperty("id");
});

test("changing a role and switching off are audited with old and new values", async () => {
  await setRole(admin, officer.id, "auditor", exec);
  await setActive(admin, officer.id, false, exec);
  expect(await auditRows("staff.role")).toEqual([{ actor_id: admin.id, entity_id: officer.id, meta: { from: "officer", to: "auditor" } }]);
  expect(await auditRows("staff.active")).toEqual([{ actor_id: admin.id, entity_id: officer.id, meta: { from: true, to: false } }]);
  expect((await listStaff(exec)).find((s) => s.id === officer.id)).toMatchObject({ role: "auditor", isActive: false });
});

test("an admin cannot remove their own admin access", async () => {
  const msg = "You cannot remove your own admin access";
  await expect(setRole(admin, admin.id, "officer", exec)).rejects.toThrow(msg);
  await expect(setActive(admin, admin.id, false, exec)).rejects.toThrow(msg);
});

test("roles can only be changed between staff roles", async () => {
  await expect(setRole(admin, officer.id, "student", exec)).rejects.toThrow("Choose officer, admin or auditor");
});

test("confirming a student marks them verified and is audited", async () => {
  const { rows } = await exec(
    "insert into students (student_number, full_name, email, nationality_code) values ('CU1', 'Amani', 'amani@students.cavendish.ac.ug', 'KE') returning id",
  );
  const id = String(rows[0].id);
  await verifyStudent(admin, id, exec);
  expect((await exec("select verification from students where id = $1", [id])).rows[0].verification).toBe("verified");
  expect(await auditRows("student.verify")).toEqual([{ actor_id: admin.id, entity_id: id, meta: { from: "pending", to: "verified" } }]);
});

test("sign-in problems group refusals by email and include students waiting for confirmation", async () => {
  await recordRefusal("kid@gmail.com", "domain", exec);
  await recordRefusal("Kid@gmail.com", "domain", exec);
  await recordRefusal("old@cavendish.ac.ug", "inactive", exec);
  await exec(
    "insert into students (student_number, full_name, email, nationality_code) values ('CU1', 'Amani', 'amani@students.cavendish.ac.ug', 'KE')",
  );
  const problems = await signInProblems(exec);
  expect(problems.map((p) => ({ email: p.email, reason: p.reason, count: p.count, studentId: p.studentId, userId: p.userId }))).toEqual(
    expect.arrayContaining([
      { email: "kid@gmail.com", reason: "domain", count: 2, studentId: null, userId: null },
      { email: "old@cavendish.ac.ug", reason: "inactive", count: 1, studentId: null, userId: null },
      { email: "amani@students.cavendish.ac.ug", reason: "awaiting_verification", count: 1, studentId: expect.any(String), userId: null },
    ]),
  );
  expect(problems).toHaveLength(3);
  expect(problems.every((p) => typeof p.at === "string")).toBe(true);
});
