import { expect, test } from "vitest";
import { countdown } from "@/domain/status/countdown";

test("a long way off: days left, valid, and the share of the pass still to run", () => {
  expect(countdown({ expiry: "2027-06-10", issue: "2026-06-10", durationMonths: 12 }, "2026-12-10")).toEqual({
    tone: "valid",
    word: "Valid",
    figure: "182",
    unit: "days left",
    note: null,
    remaining: 182 / 365,
  });
});

test("inside 90 days reads 'Renew soon'; inside 30 'Renew now'; one day is singular", () => {
  expect(countdown({ expiry: "2027-02-10" }, "2026-12-10")).toMatchObject({ tone: "watch", word: "Renew soon", figure: "62" });
  expect(countdown({ expiry: "2026-12-11" }, "2026-12-10")).toMatchObject({ tone: "urgent", word: "Renew now", figure: "1", unit: "day left" });
  expect(countdown({ expiry: "2026-12-10" }, "2026-12-10")).toMatchObject({ tone: "urgent", word: "Ends today", figure: "0", unit: "days left" });
});

test("expired: days late and the penalty so far", () => {
  expect(countdown({ expiry: "2026-12-31" }, "2027-01-01")).toMatchObject({
    tone: "expired",
    word: "Expired",
    figure: "1",
    unit: "day late",
    note: "USD 20 penalty so far",
    remaining: 0,
  });
  expect(countdown({ expiry: "2026-12-01" }, "2026-12-10")).toMatchObject({ figure: "9", unit: "days late", note: "USD 180 penalty so far" });
});

test("no bar unless the pass length is known; length from months when there is no start date", () => {
  expect(countdown({ expiry: "2027-02-10" }, "2026-12-10").remaining).toBeNull();
  expect(countdown({ expiry: "2027-03-10", durationMonths: 6 }, "2026-12-10").remaining).toBeCloseTo(90 / 182, 2);
});

test("no pass recorded", () => {
  expect(countdown({ expiry: null }, "2026-12-10")).toMatchObject({ tone: "none", word: "No end date yet", figure: "–", remaining: null });
});
