import { expect, test } from "vitest";
import { IDLE_MS, idleExpired } from "@/domain/auth/idle";

const now = Date.UTC(2026, 11, 10, 12);
test("staff sessions end after 8 hours without activity", () => {
  expect(IDLE_MS).toBe(8 * 3600_000);
  expect(idleExpired(String(now - (8 * 60 - 1) * 60_000), now)).toBe(false);
  expect(idleExpired(String(now - (8 * 60 + 1) * 60_000), now)).toBe(true);
});
test("no record of activity yet, or a garbled one, never signs anyone out", () => {
  expect(idleExpired(undefined, now)).toBe(false);
  expect(idleExpired("abc", now)).toBe(false);
});
