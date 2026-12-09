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

  test("app_user is not in neon_superuser", async () => {
    const [{ member }] = await sql`select pg_has_role(current_user, 'neon_superuser', 'member') as member`;
    expect(member).toBe(false);
  });

  test("audit_log rows can be added but not changed or deleted", async () => {
    await sql`insert into audit_log (action) values ('test.live')`;
    await expect(sql`update audit_log set action = 'x' where action = 'test.live'`).rejects.toThrow(/permission denied/);
    await expect(sql`delete from audit_log where action = 'test.live'`).rejects.toThrow(/permission denied/);
  });
});
