import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import type { Profile } from "@/domain/student/profile";
import { getProfile, listCountries, saveProfile } from "@/server/student/profile";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

afterEach(async () => {
  await db.close();
});

let amani: { id: string; email: string; name: string; role: "student" };
beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  const { rows } = await exec(
    "insert into users (auth_user_id, email, role, name) values ('a1', 'amani@students.cavendish.ac.ug', 'student', 'Amani') returning id",
  );
  amani = { id: String(rows[0].id), email: "amani@students.cavendish.ac.ug", name: "Amani", role: "student" };
});

const profile: Profile = {
  fullName: "Amani Otieno",
  studentNumber: "CU/2025/0042",
  faculty: "Science and Technology",
  programme: "BSc Software Engineering",
  yearOfStudy: 2,
  intake: "Aug 2025",
  isContinuing: true,
  phone: "+254712345678",
  nationalityCode: "KE",
  passportNumber: "AK1234567",
  passportExpiry: "2029-05-01",
};

test("a student with no profile gets null", async () => {
  expect(await getProfile(amani.id, exec)).toBeNull();
});

test("a new profile is saved, awaits verification, and reads back with the country", async () => {
  expect(await saveProfile(amani, profile, exec)).toEqual({ ok: true });
  expect(await getProfile(amani.id, exec)).toMatchObject({
    ...profile,
    email: "amani@students.cavendish.ac.ug",
    countryName: "Kenya",
    feeExempt: true,
    verification: "pending",
    consentGiven: true,
    passExpiry: null,
    passportWarning: false,
  });
});

test("saving again updates the same record and keeps consent", async () => {
  await saveProfile(amani, profile, exec);
  await saveProfile(amani, { ...profile, phone: "+256772123456" }, exec);
  expect((await exec("select count(*)::int as n from students")).rows[0].n).toBe(1);
  expect(await getProfile(amani.id, exec)).toMatchObject({ phone: "+256772123456", consentGiven: true });
});

test("an office record with the same student number is linked and stays verified", async () => {
  await exec(
    "insert into students (student_number, full_name, email, nationality_code, verification) values ('CU/2025/0042', 'Amani O', 'amani@students.cavendish.ac.ug', 'KE', 'verified')",
  );
  expect(await saveProfile(amani, profile, exec)).toEqual({ ok: true });
  expect(await getProfile(amani.id, exec)).toMatchObject({ verification: "verified", fullName: "Amani Otieno" });
  expect((await exec("select count(*)::int as n from students")).rows[0].n).toBe(1);
});

test("a student number already linked to someone else is refused", async () => {
  const { rows } = await exec(
    "insert into users (auth_user_id, email, role, name) values ('b1', 'baraka@students.cavendish.ac.ug', 'student', 'Baraka') returning id",
  );
  await saveProfile({ id: String(rows[0].id), email: "baraka@students.cavendish.ac.ug", name: "Baraka", role: "student" }, profile, exec);
  expect(await saveProfile(amani, profile, exec)).toEqual({
    ok: false,
    errors: { studentNumber: "This student number is already linked to another account. Contact the Dean of Students office" },
  });
});

test("an unknown or blocked nationality is refused", async () => {
  expect(await saveProfile(amani, { ...profile, nationalityCode: "ZZ" }, exec)).toEqual({
    ok: false,
    errors: { nationalityCode: "Choose your nationality from the list" },
  });
  expect(await saveProfile(amani, { ...profile, nationalityCode: "UG" }, exec)).toMatchObject({ ok: false });
});

test("saving a profile writes an audit row without the passport number", async () => {
  await saveProfile(amani, profile, exec);
  const { rows } = await exec("select action, meta from audit_log where action = 'student.profile'");
  expect(rows).toHaveLength(1);
  expect(JSON.stringify(rows[0].meta)).not.toContain("AK1234567");
});

test("the country list has every selectable country and leaves out Uganda", async () => {
  const list = await listCountries(exec);
  expect(list.length).toBeGreaterThan(240);
  expect(list.find((c) => c.code === "UG")).toBeUndefined();
  expect(list.find((c) => c.code === "KE")).toEqual({ code: "KE", name: "Kenya", demonym: "Kenyan", feeExempt: true });
});
