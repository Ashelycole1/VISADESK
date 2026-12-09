import { describe, expect, test } from "vitest";
import { daysBetween, kampalaToday, passStatus, validityLabel } from "@/domain/status/rules";

describe("passStatus: PRD acceptance flow 3", () => {
  test("21 days before expiry is urgent", () => {
    expect(passStatus("2026-12-31", "2026-12-10")).toEqual({ validity: "urgent", daysLeft: 21, overstayDays: 0, penaltyUsd: 0 });
    expect(validityLabel(passStatus("2026-12-31", "2026-12-10"))).toBe("21 days left");
  });
  test("expiry day reads 'Expires today'", () => {
    expect(validityLabel(passStatus("2026-12-31", "2026-12-31"))).toBe("Expires today");
  });
  test("the day after expiry is overstay day 1 with USD 20", () => {
    expect(passStatus("2026-12-31", "2027-01-01")).toMatchObject({ validity: "expired", overstayDays: 1, penaltyUsd: 20 });
    expect(validityLabel(passStatus("2026-12-31", "2027-01-01"))).toBe("Expired 1 day ago");
    expect(validityLabel(passStatus("2026-12-31", "2027-01-03"))).toBe("Expired 3 days ago");
  });
});

describe("passStatus: band edges", () => {
  test.each([
    ["2027-01-09", "urgent"], // d = 30
    ["2027-01-10", "watch"], // d = 31
    ["2027-03-10", "watch"], // d = 90
    ["2027-03-11", "valid"], // d = 91
  ])("expiry %s on 10 Dec 2026 is %s", (expiry, band) => {
    expect(passStatus(expiry, "2026-12-10").validity).toBe(band);
  });
  test("watch label", () => {
    expect(validityLabel(passStatus("2027-02-01", "2026-12-10"))).toBe("Expires in 53 days");
  });
  test("valid label", () => {
    expect(validityLabel(passStatus("2027-12-01", "2026-12-10"))).toBe("Valid");
  });
  test("no pass recorded", () => {
    expect(passStatus(null, "2026-12-10")).toEqual({ validity: "no_record", daysLeft: null, overstayDays: 0, penaltyUsd: 0 });
    expect(validityLabel(passStatus(null, "2026-12-10"))).toBe("No pass recorded");
  });
  test("penalty per day is configurable", () => {
    expect(passStatus("2026-12-31", "2027-01-05", 25).penaltyUsd).toBe(125);
  });
});

describe("dates", () => {
  test("leap year", () => {
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });
  test("Kampala midnight (Review Focus 1)", () => {
    expect(kampalaToday(new Date("2026-12-30T22:30:00Z"))).toBe("2026-12-31");
    expect(kampalaToday(new Date("2026-12-30T20:59:00Z"))).toBe("2026-12-30");
  });
  test("expiry day in Kampala while it is still the 30th in UTC", () => {
    const today = kampalaToday(new Date("2026-12-30T22:30:00Z"));
    expect(validityLabel(passStatus("2026-12-31", today))).toBe("Expires today");
  });
});
