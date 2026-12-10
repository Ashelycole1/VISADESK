import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { audit, recordSignIn, recordRefusal } from "@/server/audit/audit";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});

const addUser = async (role: string, email: string) =>
  String(
    (await exec("insert into users (auth_user_id, email, role, name) values ($1, $2, $3, 'Someone') returning id", ["auth-" + email, email, role]))
      .rows[0].id,
  );
const rows = async () => (await exec("select actor_id, action, entity, entity_id, meta, host(ip) as ip from audit_log order by id")).rows;

test("an entry is stored with every field", async () => {
  const actor = await addUser("officer", "o@cavendish.ac.ug");
  await audit(
    { actorId: actor, action: "pass.edit", entity: "pass_records", entityId: actor, meta: { from: "2026-01-01" }, ip: "10.0.0.1" },
    exec,
  );
  expect(await rows()).toEqual([
    { actor_id: actor, action: "pass.edit", entity: "pass_records", entity_id: actor, meta: { from: "2026-01-01" }, ip: "10.0.0.1" },
  ]);
});

test.each(["passport_number", "passportNumber", "token", "image"])("meta with %s is refused", async (key) => {
  await expect(audit({ actorId: null, action: "x.y", meta: { [key]: "secret" } }, exec)).rejects.toThrow(
    "audit meta must not contain sensitive fields",
  );
  expect(await rows()).toEqual([]);
});

test("a staff sign-in is logged once per session", async () => {
  const id = await addUser("officer", "o@cavendish.ac.ug");
  const officer = { id, email: "o@cavendish.ac.ug", name: "O", role: "officer" as const };
  await recordSignIn(officer, "sess-1", exec);
  await recordSignIn(officer, "sess-1", exec);
  await recordSignIn(officer, "sess-2", exec);
  const r = await rows();
  expect(r.map((x) => [x.action, (x.meta as { session: string }).session])).toEqual([
    ["auth.signin", "sess-1"],
    ["auth.signin", "sess-2"],
  ]);
});

test("a student sign-in is not logged", async () => {
  const id = await addUser("student", "s@cavendish.ac.ug");
  await recordSignIn({ id, email: "s@cavendish.ac.ug", name: "S", role: "student" }, "sess-1", exec);
  expect(await rows()).toEqual([]);
});

test("a refused sign-in is logged with the email and reason", async () => {
  await recordRefusal("Amina@Gmail.com", "domain", exec);
  expect(await rows()).toEqual([
    { actor_id: null, action: "auth.refused", entity: null, entity_id: null, meta: { email: "amina@gmail.com", reason: "domain" }, ip: null },
  ]);
});
