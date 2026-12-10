import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { audit, listAudit } from "@/server/audit/audit";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});

test("entries come newest first with the actor's name, and system entries have none", async () => {
  const { rows } = await exec("insert into users (auth_user_id, email, role, name) values ('a', 'dean@cavendish.ac.ug', 'admin', 'Dean') returning id");
  await audit({ actorId: null, action: "auth.refused", meta: { email: "x@gmail.com", reason: "domain" } }, exec);
  await audit({ actorId: String(rows[0].id), action: "staff.role", meta: { from: "officer", to: "auditor" } }, exec);
  const list = await listAudit(exec);
  expect(list.map((e) => [e.action, e.actorName])).toEqual([
    ["staff.role", "Dean"],
    ["auth.refused", null],
  ]);
  expect(typeof list[0].at).toBe("string");
});

test("the list is capped", async () => {
  for (let i = 0; i < 5; i++) await audit({ actorId: null, action: "x.y" }, exec);
  expect(await listAudit(exec, 3)).toHaveLength(3);
});
