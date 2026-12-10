/**
 * PRD section 10 acceptance criteria, end to end through the server modules on a real Postgres (PGlite).
 * Flow 1 (phone compression) is covered by the photo quality tests and the pilot's manual pass on a
 * low-end Android phone. Flow 4 (the daily reminder job) ships in Phase 2.
 */
import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../db/harness";
import { doc, people } from "../helpers/people";
import { seed } from "@/db/seed";
import { checklist, requiredSlots } from "@/domain/documents/checklist";
import { passStatus, validityLabel } from "@/domain/status/rules";
import type { AppUser } from "@/server/auth/resolve";
import { decide, reviewQueue } from "@/server/documents/review";
import { documentUrl, listDocuments, type Storage } from "@/server/documents/uploads";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
const storage: Storage = {
  presignPut: async (key) => `https://bucket.test/put/${key}`,
  presignGet: async (key, s) => `https://bucket.test/get/${key}?exp=${s}`,
  get: async () => null,
  delete: async () => undefined,
};

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});
afterEach(async () => {
  await db.close();
});

test("2. Review: the officer rejects the oldest photo as blurry; the student is emailed and sees the reason", async () => {
  const { officer, studentId, student } = await people(exec, {});
  const older = await doc(exec, studentId, "passport_data");
  await doc(exec, studentId, "student_id");
  await exec("update documents set uploaded_at = now() - interval '2 days' where id = $1", [older]);

  const oldest = (await reviewQueue(exec))[0];
  expect(oldest.id).toBe(older);
  expect(await decide(officer, oldest.id, { decision: "reject", reasons: ["blurry"] }, exec)).toEqual({ ok: true });

  const mail = (await exec("select to_email::text as to, template, data from email_outbox")).rows;
  expect(mail).toEqual([expect.objectContaining({ to: student.email, template: "doc_rejected" })]);
  expect(String((mail[0].data as { reason: string }).reason).toLowerCase()).toContain("blurry");

  const item = checklist(requiredSlots(false), await listDocuments(studentId, exec)).find((i) => i.docType === "passport_data")!;
  expect(item.state).toBe("rejected");
  expect(item.latest?.rejectReasons).toEqual(["blurry"]);
});

test("3. Status: a pass ending 31/12/2026 reads correctly on the 10th, the 31st and 1 January", () => {
  const dec10 = passStatus("2026-12-31", "2026-12-10");
  expect([dec10.validity, validityLabel(dec10)]).toEqual(["urgent", "21 days left"]);
  expect(validityLabel(passStatus("2026-12-31", "2026-12-31"))).toBe("Expires today");
  const jan1 = passStatus("2026-12-31", "2027-01-01");
  expect(validityLabel(jan1)).toBe("Expired 1 day ago");
  expect(jan1.penaltyUsd).toBe(20);
});

test("5. Access: another student cannot open a document link, even with its id; staff views are audited", async () => {
  const { officer, studentId } = await people(exec, {});
  const id = await doc(exec, studentId, "student_id");
  const u = await exec("insert into users (auth_user_id, email, role, name) values ('b', 'bob@students.cavendish.ac.ug', 'student', 'Bob') returning id");
  const bob: AppUser = { id: String(u.rows[0].id), email: "bob@students.cavendish.ac.ug", name: "Bob", role: "student" };

  expect(await documentUrl(bob, id, { exec, storage })).toBeNull();
  expect(await documentUrl(officer, id, { exec, storage })).toMatch(/exp=300$/);
  const views = (await exec("select actor_id, entity_id from audit_log where action = 'document.view'")).rows;
  expect(views).toEqual([{ actor_id: officer.id, entity_id: id }]);
});
