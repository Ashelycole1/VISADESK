import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { resolveAppUser } from "@/server/auth/resolve";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
const deps = () => ({ exec });

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});

const session = (email: string, authUserId = "auth-" + email) => ({ authUserId, email, name: "Amina Otieno" });

test("a new university email becomes a student", async () => {
  const user = await resolveAppUser(session("amina@cavendish.ac.ug"), deps());
  expect(user).toMatchObject({ email: "amina@cavendish.ac.ug", name: "Amina Otieno", role: "student" });
  expect((await exec("select count(*)::int as n from users")).rows[0].n).toBe(1);
});

test("signing in twice does not create a second account", async () => {
  await resolveAppUser(session("amina@cavendish.ac.ug"), deps());
  const again = await resolveAppUser(session("Amina@Cavendish.ac.ug"), deps());
  expect(again).toMatchObject({ role: "student" });
  expect((await exec("select count(*)::int as n from users")).rows[0].n).toBe(1);
});

test("a personal email is refused and nothing is created", async () => {
  expect(await resolveAppUser(session("amina@gmail.com"), deps())).toEqual({ refuse: "domain" });
  expect((await exec("select count(*)::int as n from users")).rows[0].n).toBe(0);
});

test("the allowed domains come from settings", async () => {
  await exec(`update settings set value = '["example.org"]' where key = 'allowed_domains'`);
  expect(await resolveAppUser(session("amina@cavendish.ac.ug"), deps())).toEqual({ refuse: "domain" });
  expect(await resolveAppUser(session("amina@example.org"), deps())).toMatchObject({ role: "student" });
});

test("a pre-created staff member keeps their role and gets linked on first sign-in", async () => {
  await exec("insert into users (auth_user_id, email, role, name) values ('pending:dean@cavendish.ac.ug', 'dean@cavendish.ac.ug', 'officer', 'Dean')");
  const user = await resolveAppUser(session("dean@cavendish.ac.ug", "auth-real-1"), deps());
  expect(user).toMatchObject({ role: "officer", name: "Dean" });
  expect((await exec("select auth_user_id from users")).rows[0].auth_user_id).toBe("auth-real-1");
});

test("a switched-off account is refused", async () => {
  await exec("insert into users (auth_user_id, email, role, name, is_active) values ('x', 'old@cavendish.ac.ug', 'officer', 'Old', false)");
  expect(await resolveAppUser(session("old@cavendish.ac.ug"), deps())).toEqual({ refuse: "inactive" });
});

test("an admin-created staff account outside the university domain can sign in", async () => {
  await exec("insert into users (auth_user_id, email, role, name) values ('pending:ops@example.com', 'ops@example.com', 'admin', 'Ops')");
  const user = await resolveAppUser(session("ops@example.com", "auth-ops"), deps());
  expect(user).toMatchObject({ email: "ops@example.com", role: "admin" });
});

test("an outside-domain student account is still refused", async () => {
  await exec("insert into users (auth_user_id, email, role, name) values ('x', 'kid@example.com', 'student', 'Kid')");
  expect(await resolveAppUser(session("kid@example.com"), deps())).toEqual({ refuse: "domain" });
});
