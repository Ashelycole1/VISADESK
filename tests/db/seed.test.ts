import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./harness";
import { searchCountries, seed, type Exec } from "@/db/seed";

let db: PGlite;
let exec: Exec;

const count = async (t: string) => Number((await db.query<{ n: number }>(`select count(*)::int as n from ${t}`)).rows[0].n);
const row = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows[0];
const col = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows.map((r) => Object.values(r)[0]);
const settingsObject = async () =>
  Object.fromEntries((await db.query<{ key: string; value: unknown }>("select key, value from settings")).rows.map((r) => [r.key, r.value]));

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  exec = (sql, params) => db.query(sql, params as unknown[]);
  await seed(exec);
});

test("seeds every country, with Uganda not selectable", async () => {
  expect(await count("countries")).toBe(250);
  expect(await row("select selectable from countries where code='UG'")).toEqual({ selectable: false });
  expect(await row("select name, demonym, region from countries where code='KE'")).toEqual({ name: "Kenya", demonym: "Kenyan", region: "Africa" });
});

test("East African neighbours are fee-exempt", async () => {
  expect(await col("select code from countries where fee_exempt order by code")).toEqual(["BI", "KE", "RW", "SS", "TZ"]);
});

test("country search matches name, demonym or code and never offers Uganda", async () => {
  for (const q of ["ken", "Kenyan", "KE", "kenya"]) expect((await searchCountries(q, exec))[0].code).toBe("KE");
  expect((await searchCountries("uga", exec)).map((c) => c.code)).not.toContain("UG");
  expect((await searchCountries("a", exec)).length).toBeLessThanOrEqual(10);
  expect(await searchCountries("   ", exec)).toEqual([]);
});

test("country search tolerates a typo", async () => {
  expect((await searchCountries("Tanzanya", exec)).map((c) => c.code)).toContain("TZ");
});

test("seeds the seven document types in order", async () => {
  expect(await col("select code from document_types order by sort_order")).toEqual([
    "visa_page", "passport_data", "student_id", "proof_of_registration", "admission_letter", "fees_statement", "exam_results",
  ]);
  expect(await row("select pages from document_types where code='admission_letter'")).toEqual({ pages: 2 });
  expect(await row("select applies_to from document_types where code='exam_results'")).toEqual({ applies_to: "continuing" });
});

test("seeds the default settings", async () => {
  expect(await settingsObject()).toMatchObject({
    reminder_days: [90, 60, 30, 14, 7, 0], overdue_every_days: 7, fee_usd: 100, penalty_usd_per_day: 20,
    allowed_domains: ["cavendish.ac.ug"], email_daily_cap: 100, reply_to: "dos@cavendish.ac.ug", retention_months: 12,
  });
});

test("seeding again changes nothing and keeps edited settings", async () => {
  await db.exec("update settings set value = '30' where key = 'fee_usd'");
  await db.exec("update countries set fee_exempt = true where code = 'NG'");
  await seed(exec);
  expect(await count("countries")).toBe(250);
  expect(await count("document_types")).toBe(7);
  expect(await row("select value from settings where key = 'fee_usd'")).toEqual({ value: 30 });
  expect(await row("select fee_exempt from countries where code = 'NG'")).toEqual({ fee_exempt: true });
});
