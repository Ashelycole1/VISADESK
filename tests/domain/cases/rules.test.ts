import { expect, test } from "vitest";
import { actionNeeded, autoCaseStatus, caseLabel, runwayGroup } from "@/domain/cases/rules";

test("case labels match the PRD", () => {
  expect(["not_started", "documents_pending", "under_review", "ready", "submitted", "renewed", "closed"].map(caseLabel)).toEqual([
    "Not started",
    "Documents pending",
    "Under review",
    "Ready to submit",
    "Submitted to immigration",
    "Renewed",
    "Closed",
  ]);
});

test("the open case follows the photos", () => {
  const p = (sent: number, approved: number, retake = 0) => ({ total: 7, sent, approved, retake, missing: 7 - sent - retake });
  expect(autoCaseStatus(p(3, 1))).toBe("documents_pending");
  expect(autoCaseStatus(p(6, 6, 1))).toBe("documents_pending");
  expect(autoCaseStatus(p(7, 5))).toBe("under_review");
  expect(autoCaseStatus(p(7, 7))).toBe("ready");
});

test.each([
  ["expired", -3, "expired"],
  ["urgent", 0, "d0_30"],
  ["urgent", 30, "d0_30"],
  ["watch", 31, "d31_60"],
  ["watch", 60, "d31_60"],
  ["watch", 61, "d61_90"],
  ["valid", 91, "over90"],
  ["no_record", null, "no_record"],
] as const)("%s with %s days falls in %s", (validity, days, group) => {
  expect(runwayGroup(validity, days)).toBe(group);
});

const base = { validity: "valid" as const, daysLeft: 200, caseStatus: "not_started", passportWarning: false, oldestRejectionDays: null as number | null };

test("action needed reasons, in order of urgency", () => {
  expect(actionNeeded(base)).toEqual([]);
  expect(actionNeeded({ ...base, validity: "expired", daysLeft: -4, caseStatus: "documents_pending" })).toEqual(["Pass expired, not yet submitted to immigration"]);
  expect(actionNeeded({ ...base, validity: "expired", daysLeft: -4, caseStatus: "submitted" })).toEqual([]);
  expect(actionNeeded({ ...base, validity: "urgent", daysLeft: 12 })).toEqual(["Ends in 12 days, no renewal started"]);
  expect(actionNeeded({ ...base, validity: "urgent", daysLeft: 0 })).toEqual(["Ends today, no renewal started"]);
  expect(actionNeeded({ ...base, oldestRejectionDays: 7 })).toEqual(["Rejected photo not re-sent for 7 days"]);
  expect(actionNeeded({ ...base, oldestRejectionDays: 6 })).toEqual([]);
  expect(actionNeeded({ ...base, passportWarning: true })).toEqual(["Passport ends before the pass can be renewed"]);
});
