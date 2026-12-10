import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { ALL_SLOTS, doc, people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { kampalaToday } from "@/domain/status/rules";
import { closeCase, currentCase, openCase, renewCase, submitCase, syncCase } from "@/server/cases/cases";
import { passHistory, recordPass } from "@/server/passes/passes";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let p: Awaited<ReturnType<typeof people>>;
const today = kampalaToday();
const plusDays = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);
const templates = async () => (await exec("select template from email_outbox order by created_at")).rows.map((r) => r.template);

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  p = await people(exec);
  await recordPass(p.officer, p.studentId, { expiry: plusDays(25), feeStatus: "unpaid" }, exec);
});
afterEach(async () => {
  await db.close();
});

test("no photos, no case; the first upload opens one that follows the photos", async () => {
  expect(await syncCase(p.studentId, exec)).toBe("not_started");
  await doc(exec, p.studentId, "student_id");
  expect(await syncCase(p.studentId, exec)).toBe("documents_pending");
  for (const [t, page] of ALL_SLOTS.filter(([t]) => t !== "student_id")) await doc(exec, p.studentId, t, "uploaded", page);
  expect(await syncCase(p.studentId, exec)).toBe("under_review");
  await exec("update documents set status = 'approved'");
  expect(await syncCase(p.studentId, exec)).toBe("ready");
  expect(await currentCase(p.studentId, exec)).toMatchObject({ status: "ready" });
});

test("staff can open a case before any photo; only one open case at a time", async () => {
  expect(await openCase(p.officer, p.studentId, exec)).toEqual({ ok: true });
  expect(await currentCase(p.studentId, exec)).toMatchObject({ status: "documents_pending" });
  expect(await openCase(p.officer, p.studentId, exec)).toEqual({ ok: false, error: "This student already has an open renewal." });
});

async function readyCase() {
  for (const [t, page] of ALL_SLOTS) await doc(exec, p.studentId, t, "approved", page);
  await syncCase(p.studentId, exec);
  return (await currentCase(p.studentId, exec))!.id;
}

test("submitting needs every photo approved and a date that is not in the future", async () => {
  await doc(exec, p.studentId, "student_id");
  await syncCase(p.studentId, exec);
  const pending = (await currentCase(p.studentId, exec))!.id;
  expect(await submitCase(p.officer, pending, today, exec)).toEqual({ ok: false, error: "Approve every photo before submitting." });
  await exec("delete from renewal_cases");
  await exec("delete from documents");
  const id = await readyCase();
  expect(await submitCase(p.officer, id, plusDays(1), exec)).toEqual({ ok: false, error: "The date cannot be in the future." });
  expect(await submitCase(p.officer, id, today, exec)).toEqual({ ok: true });
  expect(await currentCase(p.studentId, exec)).toMatchObject({ status: "submitted", submittedOn: today });
  expect(await templates()).toEqual(["case_submitted"]);
});

test("renewing creates the new current pass, archives the old one and closes the case", async () => {
  const id = await readyCase();
  expect(await renewCase(p.officer, id, { newExpiry: plusDays(365), durationMonths: 12, feeStatus: "paid" }, exec)).toEqual({
    ok: false,
    error: "Submit the case to immigration first.",
  });
  await submitCase(p.officer, id, today, exec);
  expect(await renewCase(p.officer, id, { newExpiry: plusDays(10), durationMonths: 12, feeStatus: "paid" }, exec)).toEqual({
    ok: false,
    error: "The new end date must be after the current one.",
  });
  expect(await renewCase(p.officer, id, { newExpiry: plusDays(365), durationMonths: 12, feeStatus: "paid" }, exec)).toEqual({ ok: true });
  const h = await passHistory(p.studentId, exec);
  expect(h.map((x) => [x.expiry, x.current])).toEqual([
    [plusDays(365), true],
    [plusDays(25), false],
  ]);
  expect(await currentCase(p.studentId, exec)).toBeNull();
  const c = (await exec("select status, new_pass_id is not null as linked, closed_at is not null as closed from renewal_cases")).rows[0];
  expect(c).toEqual({ status: "renewed", linked: true, closed: true });
  expect(await templates()).toEqual(["case_submitted", "renewed"]);
});

test("photos from a finished renewal do not reopen a case", async () => {
  const id = await readyCase();
  await submitCase(p.officer, id, today, exec);
  await renewCase(p.officer, id, { newExpiry: plusDays(365), durationMonths: 12, feeStatus: "paid" }, exec);
  expect(await syncCase(p.studentId, exec)).toBe("not_started");
});

test("closing needs a reason and ends the case", async () => {
  await openCase(p.officer, p.studentId, exec);
  const id = (await currentCase(p.studentId, exec))!.id;
  expect(await closeCase(p.officer, id, "", exec)).toEqual({ ok: false, error: "Say why the case is closed." });
  expect(await closeCase(p.officer, id, "Graduated", exec)).toEqual({ ok: true });
  expect(await currentCase(p.studentId, exec)).toBeNull();
  expect(await openCase(p.student, p.studentId, exec)).toEqual({ ok: false, error: "Only office staff can do this." });
});
