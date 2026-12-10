import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { seed } from "@/db/seed";
import { staffOverview } from "@/server/overview/overview";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);

afterEach(async () => {
  await db.close();
});

beforeEach(async () => {
  db = await freshDb();
  await seed(exec);
});

let n = 0;
async function student(opts: { daysFromToday?: number; verified?: boolean } = {}) {
  n++;
  const { rows } = await exec(
    `insert into students (student_number, full_name, email, nationality_code, verification)
     values ($1, 'Student ' || $1, $1 || '@students.cavendish.ac.ug', 'KE', $2) returning id`,
    [`CU${n}`, opts.verified === false ? "pending" : "verified"],
  );
  if (opts.daysFromToday !== undefined) {
    await exec("insert into pass_records (student_id, expiry_date) values ($1, app_today() + $2::int)", [rows[0].id, opts.daysFromToday]);
  }
}

test("an empty office has all zeros", async () => {
  expect(await staffOverview(exec)).toEqual({
    students: 0,
    expired: 0,
    endingIn30: 0,
    noPassRecord: 0,
    awaitingVerification: 0,
    penaltyUsd: 0,
  });
});

test("counts come from the live status view", async () => {
  await student({ daysFromToday: -3 }); // expired 3 days: USD 60
  await student({ daysFromToday: -1 }); // expired 1 day: USD 20
  await student({ daysFromToday: 10 }); // urgent
  await student({ daysFromToday: 0 }); // ends today, still urgent
  await student({ daysFromToday: 200 }); // valid
  await student({ verified: false }); // no pass, awaiting
  expect(await staffOverview(exec)).toEqual({
    students: 6,
    expired: 2,
    endingIn30: 2,
    noPassRecord: 1,
    awaitingVerification: 1,
    penaltyUsd: 80,
  });
});
