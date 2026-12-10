import { afterEach, beforeEach, expect, test } from "vitest";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { freshDb } from "../../db/harness";
import { handleAuthEvent } from "@/server/auth/auth-events";

let db: PGlite;
const exec = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
});
afterEach(async () => {
  await db.close();
});

const now = new Date("2026-12-10T08:00:00Z");
const otp = (id = "e1", extra: Record<string, unknown> = {}) => ({
  event_id: id,
  event_type: "send.otp",
  user: { email: "amani@students.cavendish.ac.ug" },
  event_data: { otp_code: "482913", otp_type: "sign-in", expires_at: "2026-12-10T08:05:00Z", ...extra },
});

test("a sign-in code is sent at once in the Visa Desk design", async () => {
  const sent: { to: string; subject: string; text: string }[] = [];
  const r = await handleAuthEvent(otp(), { exec, send: async (m) => (sent.push(m), { id: "x" }), appUrl: "https://v.example", now });
  expect(r).toBe("sent");
  expect(sent).toHaveLength(1);
  expect(sent[0].to).toBe("amani@students.cavendish.ac.ug");
  expect(sent[0].subject).toBe("482913 is your Visa Desk sign-in code");
  expect(sent[0].text).toContain("It works for 5 minutes");
});

test("a repeated delivery of the same event sends nothing more", async () => {
  const sent: unknown[] = [];
  const deps = { exec, send: async (m: unknown) => (sent.push(m), { id: "x" }), appUrl: "https://v.example", now };
  await handleAuthEvent(otp(), deps);
  expect(await handleAuthEvent(otp(), deps)).toBe("duplicate");
  expect(sent).toHaveLength(1);
});

test("a failed send can be retried by Neon", async () => {
  const deps = { exec, appUrl: "https://v.example", now };
  await expect(handleAuthEvent(otp(), { ...deps, send: async () => Promise.reject(new Error("smtp down")) })).rejects.toThrow();
  expect(await handleAuthEvent(otp(), { ...deps, send: async () => ({ id: "x" }) })).toBe("sent");
});

test("other events and SMS codes are ignored", async () => {
  const deps = { exec, send: async () => ({ id: "x" }), appUrl: "https://v.example", now };
  expect(await handleAuthEvent({ ...otp(), event_type: "user.created" }, deps)).toBe("ignored");
  expect(await handleAuthEvent(otp("e2", { delivery_preference: "sms" }), deps)).toBe("ignored");
});
