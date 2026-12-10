import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import type { AppUser } from "@/server/auth/resolve";
import { addNote, approveAll, decide, listNotes, reviewDetail, reviewQueue, undoDecision } from "@/server/documents/review";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let officer: AppUser;
let studentUser: AppUser;
let studentId: string;

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  const o = await exec("insert into users (auth_user_id, email, role, name) values ('o', 'grace@cavendish.ac.ug', 'officer', 'Grace') returning id");
  officer = { id: String(o.rows[0].id), email: "grace@cavendish.ac.ug", name: "Grace", role: "officer" };
  const u = await exec("insert into users (auth_user_id, email, role, name) values ('a', 'amani@students.cavendish.ac.ug', 'student', 'Amani') returning id");
  studentUser = { id: String(u.rows[0].id), email: "amani@students.cavendish.ac.ug", name: "Amani", role: "student" };
  const s = await exec(
    "insert into students (user_id, student_number, full_name, email, nationality_code) values ($1, 'CU1', 'Amani Wanjiru', 'amani@students.cavendish.ac.ug', 'KE') returning id",
    [studentUser.id],
  );
  studentId = String(s.rows[0].id);
});

let n = 0;
async function upload(docType: string, page = 1, version = 1, minutesAgo = 0, status = "uploaded") {
  const { rows } = await exec(
    `insert into documents (student_id, doc_type, page, version, storage_key, size_bytes, width, height, sha256, status, uploaded_at)
     values ($1, $2, $3, $4, $5, 1000, 1600, 1200, $6, $7, now() - make_interval(mins => $8)) returning id`,
    [studentId, docType, page, version, `k${n++}`, "a".repeat(64), status, minutesAgo],
  );
  return String(rows[0].id);
}
const outbox = async () => (await exec("select template, to_email::text as to, data from email_outbox order by created_at")).rows;

test("the queue lists photos awaiting review, oldest first, with the student", async () => {
  const newer = await upload("student_id", 1, 1, 5);
  const older = await upload("admission_letter", 2, 1, 90);
  await upload("visa_page", 1, 1, 200, "approved");
  const q = await reviewQueue(exec);
  expect(q.map((i) => i.id)).toEqual([older, newer]);
  expect(q[0]).toMatchObject({ name: "Admission letter, page 2", studentName: "Amani Wanjiru", studentNumber: "CU1", country: "Kenya" });
});

test("detail shows the previous version for comparison and progress", async () => {
  const v1 = await upload("student_id", 1, 1, 60, "superseded");
  const v2 = await upload("student_id", 1, 2, 5);
  await upload("visa_page", 1, 1, 100, "approved");
  const d = await reviewDetail(v2, exec);
  expect(d).toMatchObject({ id: v2, previousId: v1, hint: "Front of the card", approved: 1, total: 7, width: 1600, height: 1200 });
});

test("rejecting needs a reason, records it, audits it and queues the email", async () => {
  const id = await upload("fees_statement");
  expect(await decide(officer, id, { decision: "reject", reasons: [] }, exec)).toEqual({
    ok: false,
    error: "Choose a reason, so the student knows what to fix.",
  });
  expect(await decide(officer, id, { decision: "reject", reasons: ["blurry"], note: "Use daylight" }, exec)).toEqual({ ok: true });
  const doc = (await exec("select status, reject_reasons, reject_note, reviewed_by from documents where id = $1", [id])).rows[0];
  expect(doc).toEqual({ status: "rejected", reject_reasons: ["blurry"], reject_note: "Use daylight", reviewed_by: officer.id });
  expect(await outbox()).toEqual([
    {
      template: "doc_rejected",
      to: "amani@students.cavendish.ac.ug",
      data: { name: "Amani", document: "Fees statement", reason: "The photo is blurry. Use daylight", ref: id },
    },
  ]);
  expect((await exec("select action, meta from audit_log where action like 'document.%'")).rows).toEqual([
    { action: "document.reject", meta: { reasons: ["blurry"] } },
  ]);
});

test("a photo can only be decided once, and never by a student", async () => {
  const id = await upload("fees_statement");
  expect(await decide(studentUser, id, { decision: "approve" }, exec)).toEqual({ ok: false, error: "Only office staff can review photos." });
  await decide(officer, id, { decision: "approve" }, exec);
  expect(await decide(officer, id, { decision: "reject", reasons: ["blurry"] }, exec)).toEqual({
    ok: false,
    error: "This photo was already reviewed or replaced.",
  });
});

test("the last approval sends one all-approved email instead of another approval", async () => {
  const slots = ["visa_page", "passport_data", "student_id", "proof_of_registration", "fees_statement"];
  for (const s of slots) await upload(s, 1, 1, 10, "approved");
  await upload("admission_letter", 1, 1, 10, "approved");
  const last = await upload("admission_letter", 2);
  await decide(officer, last, { decision: "approve" }, exec);
  expect((await outbox()).map((r) => r.template)).toEqual(["all_approved"]);
});

test("undo within 8 seconds restores the photo and cancels the email", async () => {
  const id = await upload("fees_statement");
  await decide(officer, id, { decision: "reject", reasons: ["too_dark"] }, exec);
  expect(await undoDecision(officer, id, exec)).toEqual({ ok: true });
  expect((await exec("select status, reject_reasons, reviewed_by from documents where id = $1", [id])).rows[0]).toEqual({
    status: "uploaded",
    reject_reasons: null,
    reviewed_by: null,
  });
  expect(await outbox()).toEqual([]);
  expect(await undoDecision(officer, id, exec)).toEqual({ ok: false, error: "It is too late to undo this." });
});

test("undo is refused after the window or for someone else's decision", async () => {
  const id = await upload("fees_statement");
  await decide(officer, id, { decision: "approve" }, exec);
  const other: AppUser = { ...officer, id: studentUser.id };
  expect(await undoDecision(other, id, exec)).toEqual({ ok: false, error: "It is too late to undo this." });
  await exec("update documents set reviewed_at = now() - interval '20 seconds' where id = $1", [id]);
  expect(await undoDecision(officer, id, exec)).toEqual({ ok: false, error: "It is too late to undo this." });
});

test("approve all approves every waiting photo for the student", async () => {
  await upload("student_id");
  await upload("visa_page");
  await upload("fees_statement", 1, 1, 0, "rejected");
  expect(await approveAll(officer, studentId, exec)).toEqual({ ok: true, approved: 2 });
  expect((await exec("select count(*)::int n from documents where status = 'approved'")).rows[0].n).toBe(2);
  expect(await outbox()).toEqual([]);
});

test("office notes are kept per student, newest first, with the author", async () => {
  expect(await addNote(officer, studentId, "   ", exec)).toEqual({ ok: false, error: "Write a note first." });
  await addNote(officer, studentId, "Called about the stamp", exec);
  await addNote(officer, studentId, "Will bring the original", exec);
  const notes = await listNotes(studentId, exec);
  expect(notes.map((x) => [x.body, x.author])).toEqual([
    ["Will bring the original", "Grace"],
    ["Called about the stamp", "Grace"],
  ]);
  expect(await addNote(studentUser, studentId, "hi", exec)).toEqual({ ok: false, error: "Only office staff can add notes." });
});

test("auditors can look but not decide", async () => {
  const id = await upload("fees_statement");
  const auditor: AppUser = { ...officer, role: "auditor" };
  expect(await decide(auditor, id, { decision: "approve" }, exec)).toEqual({ ok: false, error: "Only office staff can review photos." });
  expect(await approveAll(auditor, studentId, exec)).toEqual({ ok: false, error: "Only office staff can review photos." });
  expect(await addNote(auditor, studentId, "x", exec)).toEqual({ ok: false, error: "Only office staff can add notes." });
});

test("the sidebar count is the number of photos waiting", async () => {
  const { reviewCount } = await import("@/server/documents/review");
  await upload("student_id");
  await upload("visa_page", 1, 1, 0, "approved");
  expect(await reviewCount(exec)).toBe(1);
});

test("decisions move the open case: all approved makes it ready, undo takes it back", async () => {
  const slots: [string, number][] = [["visa_page", 1], ["passport_data", 1], ["student_id", 1], ["proof_of_registration", 1], ["admission_letter", 1], ["fees_statement", 1]];
  for (const [t, page] of slots) await upload(t, page, 1, 10, "approved");
  const last = await upload("admission_letter", 2);
  await exec("insert into renewal_cases (student_id, status) values ($1, 'under_review')", [studentId]);
  await decide(officer, last, { decision: "approve" }, exec);
  expect((await exec("select status from renewal_cases")).rows).toEqual([{ status: "ready" }]);
  await undoDecision(officer, last, exec);
  expect((await exec("select status from renewal_cases")).rows).toEqual([{ status: "under_review" }]);
});
