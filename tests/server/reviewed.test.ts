import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../db/harness";
import { doc, people } from "../helpers/people";
import { seed } from "@/db/seed";
import { decide, recentlyReviewed, reviewDetail, reviewQueue } from "@/server/documents/review";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});
afterEach(async () => {
  await db.close();
});

test("a reviewed photo leaves the queue but stays open to staff, with who decided and why", async () => {
  const { officer, studentId } = await people(exec);
  const id = await doc(exec, studentId, "passport_data");
  await decide(officer, id, { decision: "reject", reasons: ["blurry"], note: "Hold it still" }, exec);

  expect(await reviewQueue(exec)).toEqual([]);
  const d = await reviewDetail(id, exec);
  expect(d).toMatchObject({ status: "rejected", reviewedBy: "Grace", rejectReasons: ["blurry"], rejectNote: "Hold it still" });
  expect(d?.reviewedAt).toBeTruthy();

  const [r] = await recentlyReviewed(exec);
  expect(r).toMatchObject({ id, decision: "rejected", reviewedBy: "Grace", isLatest: true, studentName: "Amani Wanjiru" });
});

test("a sent-back photo that the student replaced is still listed, marked as replaced", async () => {
  const { officer, studentId } = await people(exec);
  const first = await doc(exec, studentId, "student_id");
  await decide(officer, first, { decision: "reject", reasons: ["blurry"] }, exec);
  await exec("update documents set status = 'superseded' where id = $1", [first]);
  await exec(
    `insert into documents (student_id, doc_type, page, version, storage_key, size_bytes, sha256)
     values ($1, 'student_id', 1, 2, 'v2', 1000, $2)`,
    [studentId, "b".repeat(64)],
  );

  const [r] = await recentlyReviewed(exec);
  expect(r).toMatchObject({ id: first, decision: "rejected", isLatest: false });
});
