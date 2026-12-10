import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./harness";
import { migrate } from "@/db/migrate";

let db: PGlite;
let studentId: string;

async function row(sql: string) {
  return (await db.query<Record<string, unknown>>(sql)).rows[0];
}

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await db.exec("insert into countries (code, name) values ('KE', 'Kenya')");
  studentId = (
    await db.query<{ id: string }>(
      "insert into students (student_number, full_name, email, nationality_code) values ('CUU/1', 'Amina Otieno', 'amina@cavendish.ac.ug', 'KE') returning id",
    )
  ).rows[0].id;
});

const addPass = (expiry: string, current = true) =>
  db.query("insert into pass_records (student_id, expiry_date, is_current) values ($1, $2, $3)", [studentId, expiry, current]);

test("status view matches PRD acceptance flow 3", async () => {
  await addPass("2026-12-31");
  await db.exec("SET app.today = '2026-12-10'");
  expect(await row("select validity, days_left from student_status")).toEqual({ validity: "urgent", days_left: 21 });
  await db.exec("SET app.today = '2027-01-01'");
  expect(await row("select validity, overstay_days from student_status")).toEqual({ validity: "expired", overstay_days: 1 });
});

test("student without a pass is no_record", async () => {
  expect(await row("select validity, case_status from student_status")).toEqual({ validity: "no_record", case_status: "not_started" });
});

test("passport_warning when passport ends within 6 months after pass", async () => {
  await addPass("2027-01-01");
  await db.query("update students set passport_expiry = '2027-05-01' where id = $1", [studentId]);
  expect(await row("select passport_warning from student_status")).toEqual({ passport_warning: true });
  await db.query("update students set passport_expiry = '2027-08-01' where id = $1", [studentId]);
  expect(await row("select passport_warning from student_status")).toEqual({ passport_warning: false });
});

test("only one current pass per student", async () => {
  await addPass("2026-12-31");
  await expect(addPass("2027-06-30")).rejects.toThrow(/one_current_pass/);
  await expect(addPass("2026-06-30", false)).resolves.toBeDefined();
});

test("only one open case per student", async () => {
  const open = () => db.query("insert into renewal_cases (student_id) values ($1)", [studentId]);
  await open();
  await expect(open()).rejects.toThrow(/one_open_case/);
});

test("one live document per slot even when case_id is null", async () => {
  await db.exec("insert into document_types (code, label, sort_order) values ('visa_page', 'Visa page', 1)");
  const doc = (key: string, status = "uploaded") =>
    db.query(
      "insert into documents (student_id, doc_type, storage_key, size_bytes, sha256, status) values ($1, 'visa_page', $2, 1000, repeat('a', 64), $3)",
      [studentId, key, status],
    );
  await doc("k1");
  await expect(doc("k2")).rejects.toThrow(/one_live_doc/);
  await expect(doc("k3", "superseded")).resolves.toBeDefined();
});

test("audit_log cannot be updated or deleted", async () => {
  await db.exec("insert into audit_log (action) values ('test.action')");
  await expect(db.exec("update audit_log set action = 'x'")).rejects.toThrow(/audit_log is append-only/);
  await expect(db.exec("delete from audit_log")).rejects.toThrow(/audit_log is append-only/);
});

test("students.updated_at moves on update", async () => {
  const before = (await row("select updated_at from students")) as { updated_at: Date };
  await new Promise((r) => setTimeout(r, 10));
  await db.query("update students set phone = '+254700000000' where id = $1", [studentId]);
  const after = (await row("select updated_at from students")) as { updated_at: Date };
  expect(after.updated_at.getTime()).toBeGreaterThan(before.updated_at.getTime());
});

test("migrate is idempotent", async () => {
  expect(await migrate((sql) => db.exec(sql))).toEqual([]);
});
