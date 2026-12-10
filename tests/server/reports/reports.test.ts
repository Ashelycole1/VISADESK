import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { doc, people } from "../../helpers/people";
import { seed } from "@/db/seed";
import { kampalaToday } from "@/domain/status/rules";
import type { AppUser } from "@/server/auth/resolve";
import { recordPass } from "@/server/passes/passes";
import { exportStudents, reportData, toCsv } from "@/server/reports/reports";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let officer: AppUser;
const today = kampalaToday();
const plusDays = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);
const ids: Record<string, string> = {};

async function student(key: string, name: string, country: string, days: number | null) {
  const { rows } = await exec(`insert into students (student_number, full_name, email, nationality_code) values ($1, $2, $3, $4) returning id`, [
    `CU-${key}`,
    name,
    `${key}@students.cavendish.ac.ug`,
    country,
  ]);
  ids[key] = String(rows[0].id);
  if (days != null) await recordPass(officer, ids[key], { expiry: plusDays(days), feeStatus: "unpaid" }, exec);
}

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  officer = (await people(exec)).officer; // Amani Wanjiru, Kenya, no pass
  await student("mo", "Mohamed Abdi Hassan", "SO", -9);
  await student("ni", "Nia Okoro", "NG", 12);
  await student("ta", "Tendai Moyo", "ZW", 45);
  await student("li", "Linh Tran", "VN", 200);
});
afterEach(async () => {
  await db.close();
});

test("compliance and exposure figures", async () => {
  const r = await reportData(exec);
  expect(r.students).toBe(5);
  expect(r.validPass).toBe(3);
  expect(r.validPercent).toBe(60);
  expect(r.overstaying).toEqual({ students: 1, days: 9, penaltyUsd: 180 });
  expect(r.ending).toEqual({ d30: 1, d60: 2, d90: 2 });
  expect(r.noRecord).toBe(1);
});

test("renewals, review speed and reasons photos were sent back", async () => {
  await exec("insert into renewal_cases (student_id, status, closed_at) values ($1, 'renewed', now() - interval '3 days')", [ids.ni]);
  await doc(exec, ids.ta, "student_id", "approved");
  await doc(exec, ids.li, "fees_statement", "rejected");
  await exec("update documents set uploaded_at = now() - interval '30 hours', reviewed_at = now() - interval '6 hours'");
  await exec("update documents set reject_reasons = '{blurry}' where status = 'rejected'");
  const r = await reportData(exec);
  expect(r.renewedLast90).toBe(1);
  expect(r.review).toEqual({ decided: 2, approved: 1, rejected: 1, averageHours: 24 });
  expect(r.rejectReasons).toEqual([{ reason: "blurry", count: 1 }]);
});

test("figures by nationality, largest first", async () => {
  const r = await reportData(exec);
  expect(r.byCountry[0]).toMatchObject({ country: expect.any(String), students: 1 });
  expect(r.byCountry.find((c) => c.country === "Somalia")).toEqual({ country: "Somalia", students: 1, valid: 0, expired: 1 });
});

test("exports: expiring within 90 days, overstaying, or everyone; written as CSV", async () => {
  expect((await exportStudents(exec, "expiring")).map((r) => r["Name"])).toEqual(["Nia Okoro", "Tendai Moyo"]);
  expect((await exportStudents(exec, "expired")).map((r) => r["Name"])).toEqual(["Mohamed Abdi Hassan"]);
  const all = await exportStudents(exec, "all");
  expect(all).toHaveLength(5);
  expect(Object.keys(all[0])).toEqual(["Name", "Student number", "Email", "Nationality", "Pass ends", "Days left", "Status", "Renewal", "Pass verified"]);
  expect(all[0]).not.toHaveProperty("Passport number");
  expect(toCsv([{ a: 'x, "y"', b: "=1+1" }])).toBe('a,b\r\n"x, ""y""",\'=1+1\r\n');
  expect(toCsv([{ d: "-9", f: "-cmd" }])).toBe("d,f\r\n-9,'-cmd\r\n");
});
