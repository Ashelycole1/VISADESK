import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { doc, people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { kampalaToday } from "@/domain/status/rules";
import type { AppUser } from "@/server/auth/resolve";
import { recordPass } from "@/server/passes/passes";
import { actionNeededList, expiriesInMonth, listStudents, overviewData, sendReminders, studentDetail } from "@/server/students/workspace";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let officer: AppUser;
const today = kampalaToday();
const plusDays = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);
const ids: Record<string, string> = {};

async function student(key: string, name: string, country: string, days: number | null) {
  const { rows } = await exec(
    `insert into students (student_number, full_name, email, nationality_code) values ($1, $2, $3, $4) returning id`,
    [`CU-${key}`, name, `${key}@students.cavendish.ac.ug`, country],
  );
  ids[key] = String(rows[0].id);
  if (days != null) await recordPass(officer, ids[key], { expiry: plusDays(days), feeStatus: "unpaid" }, exec);
}

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  officer = (await people(exec)).officer; // also adds Amani Wanjiru (Kenya) with no pass
  await student("mo", "Mohamed Abdi Hassan", "SO", -9);
  await student("ni", "Nia Okoro", "NG", 12);
  await student("ta", "Tendai Moyo", "ZW", 45);
  await student("li", "Linh Tran", "VN", 200);
});
afterEach(async () => {
  await db.close();
});

test("the list is sorted by days left by default, with no-record students last", async () => {
  const { rows, total } = await listStudents(exec, {});
  expect(total).toBe(5);
  expect(rows.map((r) => r.name)).toEqual(["Mohamed Abdi Hassan", "Nia Okoro", "Tendai Moyo", "Linh Tran", "Amani Wanjiru"]);
  expect(rows[0]).toMatchObject({ country: "Somalia", daysLeft: -9, validity: "expired", caseStatus: "not_started", passVerified: true });
});

test("search finds by name, number, email or country", async () => {
  for (const [q, name] of [["okoro", "Nia Okoro"], ["CU-ta", "Tendai Moyo"], ["li@students", "Linh Tran"], ["somalia", "Mohamed Abdi Hassan"]]) {
    expect((await listStudents(exec, { q })).rows.map((r) => r.name)).toEqual([name]);
  }
});

test("filters by runway group, case status, nationality and fee exemption", async () => {
  expect((await listStudents(exec, { group: "d0_30" })).rows.map((r) => r.name)).toEqual(["Nia Okoro"]);
  expect((await listStudents(exec, { group: "no_record" })).rows.map((r) => r.name)).toEqual(["Amani Wanjiru"]);
  expect((await listStudents(exec, { nationality: "ZW" })).rows.map((r) => r.name)).toEqual(["Tendai Moyo"]);
  expect((await listStudents(exec, { feeExempt: true })).rows.map((r) => r.name)).toEqual(["Amani Wanjiru"]);
  await doc(exec, ids.ni, "student_id");
  await exec("insert into renewal_cases (student_id, status) values ($1, 'documents_pending')", [ids.ni]);
  expect((await listStudents(exec, { caseStatus: "documents_pending" })).rows.map((r) => r.name)).toEqual(["Nia Okoro"]);
  expect((await listStudents(exec, { caseStatus: "not_started" })).total).toBe(4);
});

test("sorting by name and paging", async () => {
  const page1 = await listStudents(exec, { sort: "name", pageSize: 2 });
  expect(page1.rows.map((r) => r.name)).toEqual(["Amani Wanjiru", "Linh Tran"]);
  const page2 = await listStudents(exec, { sort: "name", pageSize: 2, page: 2 });
  expect(page2.rows.map((r) => r.name)).toEqual(["Mohamed Abdi Hassan", "Nia Okoro"]);
  expect(page2.total).toBe(5);
});

test("overview: runway groups, waiting photos and urgent students with no case", async () => {
  await doc(exec, ids.ta, "student_id");
  const o = await overviewData(exec, 100);
  expect(o.runway).toEqual({ expired: 1, d0_30: 1, d31_60: 1, d61_90: 0, over90: 1, no_record: 1 });
  expect(o.photosWaiting).toBe(1);
  expect(o.urgentNoCase).toBe(1);
  expect(o.emailsToday).toEqual({ sent: 0, cap: 100 });
  expect(o.pipeline).toEqual({ not_started: 5, documents_pending: 0, under_review: 0, ready: 0, submitted: 0 });
  expect(o.overstay).toEqual({ students: 1, penaltyUsd: 180, longest: { name: "Mohamed Abdi Hassan", days: 9 } });
});

test("action needed lists who and why, most urgent first", async () => {
  const list = await actionNeededList(exec);
  expect(list.map((a) => [a.name, a.reasons])).toEqual([
    ["Mohamed Abdi Hassan", ["Pass expired, not yet submitted to immigration"]],
    ["Nia Okoro", ["Ends in 12 days, no renewal started"]],
  ]);
});

test("the calendar groups expiries by day for one month", async () => {
  const month = plusDays(45).slice(0, 7);
  const days = await expiriesInMonth(exec, month);
  const all = days.flatMap((d) => d.students.map((s) => [d.date, s.name]));
  expect(all).toContainEqual([plusDays(45), "Tendai Moyo"]);
  expect(await expiriesInMonth(exec, "not-a-month")).toEqual([]);
});

test("student detail brings profile, passes, case, documents and history together", async () => {
  await doc(exec, ids.ni, "student_id", "rejected");
  const d = await studentDetail(exec, ids.ni);
  expect(d).toMatchObject({ name: "Nia Okoro", country: "Nigeria", validity: "urgent", daysLeft: 12, case: null });
  expect(d!.passes).toHaveLength(1);
  expect(d!.documents.find((x) => x.docType === "student_id")).toMatchObject({ state: "rejected" });
  expect(d!.history.map((h) => h.action)).toContain("pass.record");
  expect(await studentDetail(exec, "00000000-0000-0000-0000-000000000000")).toBeNull();
});

test("reminders are queued as priority 2 with the factual sentence, and audited", async () => {
  expect(await sendReminders(officer, [ids.ni, ids.mo], exec)).toEqual({ ok: true, sent: 2 });
  const rows = (await exec("select to_email::text t, template, priority, data->>'status' s from email_outbox order by to_email")).rows;
  expect(rows).toEqual([
    { t: "mo@students.cavendish.ac.ug", template: "reminder", priority: 2, s: expect.stringMatching(/^Your student pass ended on .*, 9 days ago\.$/) },
    { t: "ni@students.cavendish.ac.ug", template: "reminder", priority: 2, s: expect.stringMatching(/, in 12 days\.$/) },
  ]);
  expect(await sendReminders({ ...officer, role: "auditor" }, [ids.ni], exec)).toEqual({ ok: false, error: "Only office staff can do this." });
  expect(await sendReminders(officer, [], exec)).toEqual({ ok: false, error: "Select at least one student." });
});
