import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { kampalaToday } from "@/domain/status/rules";
import { enterOwnExpiry, passHistory, recordPass, verifyPass } from "@/server/passes/passes";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let p: Awaited<ReturnType<typeof people>>;
const today = kampalaToday();
const plusDays = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  p = await people(exec);
});
afterEach(async () => {
  await db.close();
});

test("a student enters the end date from the visa page; it is not verified", async () => {
  expect(await enterOwnExpiry(p.student, plusDays(120), exec)).toEqual({ ok: true });
  const [pass] = await passHistory(p.studentId, exec);
  expect(pass).toMatchObject({ expiry: plusDays(120), verified: false, current: true });
  // Correcting it updates the same unverified record.
  await enterOwnExpiry(p.student, plusDays(130), exec);
  expect((await passHistory(p.studentId, exec)).map((x) => x.expiry)).toEqual([plusDays(130)]);
});

test.each([
  ["", "Enter the end date shown on your visa page."],
  ["2026-02-30", "Enter the end date shown on your visa page."],
  [plusDays(-6 * 365), "Check the year: that date is more than 5 years ago."],
  [plusDays(3 * 365), "Check the year: a student pass lasts at most 12 months."],
])("a wrong date %s is refused", async (date, error) => {
  expect(await enterOwnExpiry(p.student, date, exec)).toEqual({ ok: false, error });
});

test("once the office verifies, the student cannot change it", async () => {
  await enterOwnExpiry(p.student, plusDays(120), exec);
  const [pass] = await passHistory(p.studentId, exec);
  expect(await verifyPass(p.officer, pass.id, exec)).toEqual({ ok: true });
  expect((await passHistory(p.studentId, exec))[0]).toMatchObject({ verified: true, verifiedBy: "Grace" });
  expect(await enterOwnExpiry(p.student, plusDays(140), exec)).toEqual({
    ok: false,
    error: "The office has checked your pass already. If it changed, write to the office.",
  });
  expect(await verifyPass(p.student, pass.id, exec)).toEqual({ ok: false, error: "Only office staff can do this." });
});

test("staff record a pass: it is verified, becomes current and archives the old one", async () => {
  await enterOwnExpiry(p.student, plusDays(20), exec);
  expect(await recordPass(p.officer, p.studentId, { expiry: plusDays(300), durationMonths: 12, feeStatus: "paid" }, exec)).toEqual({ ok: true });
  const h = await passHistory(p.studentId, exec);
  expect(h.map((x) => [x.expiry, x.current, x.verified])).toEqual([
    [plusDays(300), true, true],
    [plusDays(20), false, false],
  ]);
  expect((await exec("select action from audit_log where action like 'pass.%' order by id")).rows.map((r) => r.action)).toEqual([
    "pass.student_entry",
    "pass.record",
  ]);
});
