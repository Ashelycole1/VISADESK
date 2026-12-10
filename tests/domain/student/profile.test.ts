import { expect, test } from "vitest";
import { filterCountries, validateProfile, type ProfileInput } from "@/domain/student/profile";

const countries = [
  { code: "KE", name: "Kenya", demonym: "Kenyan", feeExempt: true },
  { code: "NG", name: "Nigeria", demonym: "Nigerian", feeExempt: false },
  { code: "NE", name: "Niger", demonym: "Nigerien", feeExempt: false },
  { code: "TZ", name: "Tanzania", demonym: "Tanzanian", feeExempt: true },
];

test.each([
  ["ken", "KE"],
  ["Kenyan", "KE"],
  ["ke", "KE"],
  ["tanz", "TZ"],
])("typing %s finds %s first", (q, code) => {
  expect(filterCountries(countries, q)[0].code).toBe(code);
});

test("an exact code beats a name match, and a prefix beats a contained match", () => {
  expect(filterCountries(countries, "ne").map((c) => c.code)).toEqual(["NE"]);
  expect(filterCountries(countries, "nig").map((c) => c.code)).toEqual(["NE", "NG"]);
});

test("an empty search lists every country by name", () => {
  expect(filterCountries(countries, "  ").map((c) => c.code)).toEqual(["KE", "NE", "NG", "TZ"]);
});

const good: ProfileInput = {
  fullName: "Amani Otieno",
  studentNumber: "cu/2025/0042",
  faculty: "Science and Technology",
  programme: "BSc Software Engineering",
  yearOfStudy: "2",
  intake: "Aug 2025",
  isContinuing: "continuing",
  phone: "+254 712 345 678",
  nationalityCode: "KE",
  passportNumber: "ak 1234567",
  passportExpiry: "2029-05-01",
  consent: "on",
};

test("a complete profile is cleaned up", () => {
  expect(validateProfile(good, "2026-12-10")).toEqual({
    ok: true,
    value: {
      fullName: "Amani Otieno",
      studentNumber: "CU/2025/0042",
      faculty: "Science and Technology",
      programme: "BSc Software Engineering",
      yearOfStudy: 2,
      intake: "Aug 2025",
      isContinuing: true,
      phone: "+254712345678",
      nationalityCode: "KE",
      passportNumber: "AK1234567",
      passportExpiry: "2029-05-01",
    },
  });
});

test("missing and malformed fields get a plain message each", () => {
  const r = validateProfile(
    { ...good, fullName: " ", studentNumber: "", phone: "0712345678", yearOfStudy: "9", nationalityCode: "", passportExpiry: "2026-12-09", consent: undefined },
    "2026-12-10",
  );
  expect(r).toEqual({
    ok: false,
    errors: {
      fullName: "Enter your full name as it appears in your passport",
      studentNumber: "Enter your student number",
      phone: "Enter your phone number with the country code, for example +256 772 123456",
      yearOfStudy: "Choose a year between 1 and 7",
      nationalityCode: "Choose your nationality",
      passportExpiry: "This passport has expired. Enter the passport you will renew your pass with",
      consent: "Tick the box to agree before you continue",
    },
  });
});

test("Uganda cannot be chosen", () => {
  expect(validateProfile({ ...good, nationalityCode: "UG" }, "2026-12-10")).toMatchObject({
    ok: false,
    errors: { nationalityCode: "Ugandan citizens do not need a student pass. Choose the passport you entered Uganda on" },
  });
});

test.each([
  ["2027-06-30", "2027-01-01", true], // ends within 6 months after the pass
  ["2026-12-31", "2027-01-01", true], // ends before the pass
  ["2027-07-01", "2027-01-01", false], // exactly 6 months after: fine
  ["2030-01-01", null, false], // no pass yet: nothing to compare
])("passport ending %s with a pass ending %s warns: %s", async (passport, pass, warn) => {
  const { passportWarning } = await import("@/domain/student/profile");
  expect(passportWarning(passport, pass)).toBe(warn);
});
