import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { cancelQueued, drainOutbox, enqueue, type Sender } from "@/server/mail/outbox";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
});
afterEach(async () => {
  await db.close();
});

const sent: { to: string; subject: string }[] = [];
const ok: Sender = async (m) => {
  sent.push({ to: m.to, subject: m.subject });
  return { id: `id-${sent.length}` };
};
beforeEach(() => void (sent.length = 0));
const opts = (over: Partial<Parameters<typeof drainOutbox>[2]> = {}) => ({ cap: 100, now: new Date(Date.now() + 1000), appUrl: "https://x", ...over });
const approved = (n: string) => ({ template: "doc_approved" as const, data: { name: n, document: "Student ID card" } });

test("events go before reminders, oldest first, and are marked sent", async () => {
  await enqueue(exec, { to: "b@x.ug", priority: 2, ...approved("B") });
  await enqueue(exec, { to: "a@x.ug", priority: 1, ...approved("A") });
  expect(await drainOutbox(exec, ok, opts())).toEqual({ sent: 2, failed: 0, waiting: 0 });
  expect(sent.map((s) => s.to)).toEqual(["a@x.ug", "b@x.ug"]);
  expect((await exec("select count(*)::int n from email_outbox where status='sent' and provider_id is not null")).rows[0].n).toBe(2);
});

test("emails delayed for undo wait until their time", async () => {
  await enqueue(exec, { to: "a@x.ug", priority: 1, delaySeconds: 10, ...approved("A") });
  expect((await drainOutbox(exec, ok, opts({ now: new Date() }))).sent).toBe(0);
  expect((await drainOutbox(exec, ok, opts({ now: new Date(Date.now() + 11_000) }))).sent).toBe(1);
});

test("the daily cap holds the rest for the next Kampala day", async () => {
  for (const n of ["A", "B", "C"]) await enqueue(exec, { to: `${n}@x.ug`, priority: 1, ...approved(n) });
  expect(await drainOutbox(exec, ok, opts({ cap: 2 }))).toEqual({ sent: 2, failed: 0, waiting: 1 });
  // Kampala is UTC+3: find a moment later today, and 00:30 tomorrow, in Kampala.
  const day = 86_400_000;
  const kampalaMidnight = Math.floor((Date.now() + 3 * 3_600_000) / day) * day - 3 * 3_600_000;
  const laterToday = new Date(Math.min(Date.now() + 60_000, kampalaMidnight + day - 1000));
  expect((await drainOutbox(exec, ok, opts({ cap: 2, now: laterToday }))).sent).toBe(0);
  expect((await drainOutbox(exec, ok, opts({ cap: 2, now: new Date(kampalaMidnight + day + 1_800_000) }))).sent).toBe(1);
});

test("a failed send is retried later, then given up after 5 attempts", async () => {
  await enqueue(exec, { to: "a@x.ug", priority: 1, ...approved("A") });
  const bad: Sender = async () => {
    throw new Error("smtp down");
  };
  let now = new Date(Date.now() + 1000);
  for (let i = 0; i < 5; i++) {
    await drainOutbox(exec, bad, opts({ now }));
    now = new Date(now.getTime() + 3_600_000);
  }
  const row = (await exec("select status, attempts, last_error from email_outbox")).rows[0];
  expect(row).toEqual({ status: "failed", attempts: 5, last_error: "smtp down" });
});

test("cancelQueued removes only unsent emails", async () => {
  const a = await enqueue(exec, { to: "a@x.ug", priority: 1, delaySeconds: 10, ...approved("A") });
  const b = await enqueue(exec, { to: "b@x.ug", priority: 1, ...approved("B") });
  await drainOutbox(exec, ok, opts({ now: new Date() }));
  expect(await cancelQueued(exec, [a, b])).toBe(1);
  expect((await exec("select to_email::text t from email_outbox")).rows).toEqual([{ t: "b@x.ug" }]);
});
