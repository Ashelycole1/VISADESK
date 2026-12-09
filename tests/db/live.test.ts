import { describe, expect, test } from "vitest";
import { neon } from "@neondatabase/serverless";

// Runs only against a real Neon branch: DATABASE_URL must be the app_user connection string.
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("live Neon database as app_user", () => {
  const sql = neon(url ?? "postgres://skip");

  test("countries are seeded", async () => {
    const [{ n }] = await sql`select count(*)::int as n from countries`;
    expect(n).toBe(250);
  });

  test("the status view is readable", async () => {
    await expect(sql`select validity from student_status limit 1`).resolves.toBeDefined();
  });

  test("audit_log rows cannot be deleted", async () => {
    await expect(sql`delete from audit_log`).rejects.toThrow();
  });
});
