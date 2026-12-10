import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { mailSettings, readSettings, setFeeExempt, updateSetting } from "@/server/admin/settings";
import type { AppUser } from "@/server/auth/resolve";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
let admin: AppUser;
const officer = { id: "00000000-0000-0000-0000-000000000001", email: "o@cavendish.ac.ug", name: "O", role: "officer" } as AppUser;

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
  const { rows } = await exec("insert into users (auth_user_id, email, role, name) values ('a', 'admin@cavendish.ac.ug', 'admin', 'Dean') returning id");
  admin = { id: String(rows[0].id), email: "admin@cavendish.ac.ug", name: "Dean", role: "admin" };
});
afterEach(async () => {
  await db.close();
});

test("an admin changes the sign-in domains; the change is audited", async () => {
  expect(await updateSetting(admin, "allowed_domains", " Cavendish.ac.ug, students.cavendish.ac.ug cavendish.ac.ug ", exec)).toEqual({ ok: true });
  expect((await readSettings(exec)).values.allowed_domains).toEqual(["cavendish.ac.ug", "students.cavendish.ac.ug"]);
  const a = (await exec("select action, meta from audit_log where action = 'settings.change'")).rows[0];
  expect(a.meta).toEqual({ key: "Who can sign in", from: "cavendish.ac.ug", to: "cavendish.ac.ug, students.cavendish.ac.ug" });
});

test("bad values are refused with a sentence", async () => {
  expect(await updateSetting(admin, "allowed_domains", "", exec)).toEqual({ ok: false, error: "Enter at least one email domain, such as cavendish.ac.ug." });
  expect(await updateSetting(admin, "allowed_domains", "not a domain!", exec)).toEqual({ ok: false, error: "“not” is not an email domain. Use the part after the @, such as cavendish.ac.ug." });
  expect(await updateSetting(admin, "email_daily_cap", "0", exec)).toEqual({ ok: false, error: "Enter a whole number from 1 to 10,000." });
  expect(await updateSetting(admin, "reply_to", "dos", exec)).toEqual({ ok: false, error: "Enter an email address, such as dos@cavendish.ac.ug." });
  expect(await updateSetting(admin, "fee_usd", "5", exec)).toEqual({ ok: false, error: "This setting cannot be changed here." });
});

test("only an admin can change settings", async () => {
  expect(await updateSetting(officer, "email_daily_cap", "150", exec)).toEqual({ ok: false, error: "Only an admin can change settings." });
});

test("the daily limit and reply address feed the mailer", async () => {
  await updateSetting(admin, "email_daily_cap", "150", exec);
  await updateSetting(admin, "reply_to", "Visa.Office@cavendish.ac.ug", exec);
  expect(await mailSettings(exec)).toEqual({ cap: 150, replyTo: "visa.office@cavendish.ac.ug" });
});

test("an admin chooses which countries pay no pass fee", async () => {
  expect(await setFeeExempt(admin, ["KE", "UG", "RW"], exec)).toEqual({ ok: true });
  expect((await readSettings(exec)).feeExempt).toEqual(["Kenya", "Rwanda", "Uganda"]);
  expect(await setFeeExempt(admin, ["XX"], exec)).toEqual({ ok: false, error: "Choose countries from the list." });
});
