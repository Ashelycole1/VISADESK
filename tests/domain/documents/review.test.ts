import { expect, test } from "vitest";
import { REJECT_REASONS, rejectionText } from "@/domain/documents/review";

test("the six reasons from the prototype, in order", () => {
  expect(REJECT_REASONS.map((r) => r.label)).toEqual(["Blurry", "Page cut off", "Wrong document", "No stamp", "Out of date", "Too dark"]);
});

test("reasons become one plain sentence for the student", () => {
  expect(rejectionText(["blurry"], null)).toBe("The photo is blurry.");
  expect(rejectionText(["cut_off", "no_stamp"], null)).toBe("Part of the page is cut off, and the stamp cannot be seen.");
  expect(rejectionText(["blurry"], "  Use daylight please ")).toBe("The photo is blurry. Use daylight please");
  expect(rejectionText([], "Wrong year")).toBe("Wrong year");
});

test("unknown codes are ignored", () => {
  expect(rejectionText(["nope", "too_dark"], null)).toBe("The photo is too dark.");
});
