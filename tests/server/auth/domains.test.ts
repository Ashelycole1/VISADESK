import { expect, test } from "vitest";
import { isAllowedEmail } from "@/server/auth/domains";

const D = ["cavendish.ac.ug"];

test("accepts the university domain in any case", () => {
  expect(isAllowedEmail("a@cavendish.ac.ug", D)).toBe(true);
  expect(isAllowedEmail("A@CAVENDISH.AC.UG", D)).toBe(true);
  expect(isAllowedEmail("  a@cavendish.ac.ug  ", D)).toBe(true);
});

test("accepts subdomains of an allowed domain", () => {
  expect(isAllowedEmail("a@students.cavendish.ac.ug", D)).toBe(true);
});

test("refuses look-alike and suffix-attack domains", () => {
  expect(isAllowedEmail("a@evilcavendish.ac.ug", D)).toBe(false);
  expect(isAllowedEmail("a@cavendish.ac.ug.attacker.com", D)).toBe(false);
  expect(isAllowedEmail("a@gmail.com", D)).toBe(false);
});

test("refuses things that are not email addresses", () => {
  expect(isAllowedEmail("not-an-email", D)).toBe(false);
  expect(isAllowedEmail("@cavendish.ac.ug", D)).toBe(false);
  expect(isAllowedEmail("a@", D)).toBe(false);
  expect(isAllowedEmail("", D)).toBe(false);
});

test("uses the part after the last @", () => {
  expect(isAllowedEmail("a@gmail.com@cavendish.ac.ug", D)).toBe(false);
});

test("an empty domain list allows nobody", () => {
  expect(isAllowedEmail("a@cavendish.ac.ug", [])).toBe(false);
});
