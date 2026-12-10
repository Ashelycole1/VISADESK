import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { hit, LIMITS } from "@/server/security/rate";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
});
afterEach(async () => {
  await db.close();
});

test("the limits from the technical design", () => {
  expect(LIMITS).toEqual({ otpEmail: [5, 3600], otpIp: [20, 3600], upload: [30, 3600] });
});

test("five sign-in codes an hour per email, then refused; other keys unaffected", async () => {
  for (let i = 0; i < 5; i++) expect(await hit(exec, "otp:a@x.ug", 5, 3600)).toBe(true);
  expect(await hit(exec, "otp:a@x.ug", 5, 3600)).toBe(false);
  expect(await hit(exec, "otp:b@x.ug", 5, 3600)).toBe(true);
});

test("hits older than the window do not count", async () => {
  for (let i = 0; i < 5; i++) await exec("INSERT INTO rate_hits (key, at) VALUES ('otp:a@x.ug', now() - interval '2 hours')");
  expect(await hit(exec, "otp:a@x.ug", 5, 3600)).toBe(true);
});

test("a refused attempt is not recorded", async () => {
  for (let i = 0; i < 6; i++) await hit(exec, "k", 2, 3600);
  expect((await exec("SELECT count(*)::int AS n FROM rate_hits WHERE key = 'k'")).rows[0].n).toBe(2);
});
