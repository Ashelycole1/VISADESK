import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { enqueue } from "@/server/mail/outbox";
import { studentMessages } from "@/server/student/messages";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});
afterEach(async () => {
  await db.close();
});

test("a student sees every email the office sent them, newest first, as short cards", async () => {
  const { student } = await people(exec, {});
  await enqueue(exec, { to: student.email, priority: 1, template: "doc_approved", data: { name: "Amani", document: "Student ID card" } });
  await exec("UPDATE email_outbox SET status = 'sent', sent_at = now() - interval '1 hour', created_at = now() - interval '1 hour'");
  await enqueue(exec, { to: student.email, priority: 1, template: "doc_rejected", data: { name: "Amani", document: "Fees statement", reason: "The photo is blurry." } });
  const m = await studentMessages(student.email, exec);
  expect(m.map((x) => x.title)).toEqual(["Retake your Fees statement photo", "One more document approved"]);
  expect(m[0]).toMatchObject({ label: "Fees statement", value: "Sent back", detail: "The photo is blurry.", tone: "action", href: "/student/documents", delivered: false });
  expect(m[1].delivered).toBe(true);
});

test("emails waiting out an undo window, and other people's emails, are not shown", async () => {
  const { student } = await people(exec, {});
  await enqueue(exec, { to: student.email, priority: 1, delaySeconds: 10, template: "doc_approved", data: { name: "Amani", document: "Student ID card" } });
  await enqueue(exec, { to: "someone.else@students.cavendish.ac.ug", priority: 1, template: "all_approved", data: { name: "Ben" } });
  expect(await studentMessages(student.email, exec)).toEqual([]);
});
