import { expect, test } from "vitest";
import { canAccess, homeFor } from "@/server/auth/route";

test("each role has a home", () => {
  expect(homeFor("student")).toBe("/student");
  expect(homeFor("officer")).toBe("/staff");
  expect(homeFor("admin")).toBe("/staff");
  expect(homeFor("auditor")).toBe("/staff");
});

test("students stay in the student portal", () => {
  expect(canAccess("student", "/student")).toBe(true);
  expect(canAccess("student", "/student/documents")).toBe(true);
  expect(canAccess("student", "/staff")).toBe(false);
  expect(canAccess("student", "/staff/queue")).toBe(false);
});

test("staff stay in the staff app", () => {
  expect(canAccess("auditor", "/staff")).toBe(true);
  expect(canAccess("officer", "/staff/queue")).toBe(true);
  expect(canAccess("officer", "/student")).toBe(false);
});

test("only admins reach the admin console", () => {
  expect(canAccess("admin", "/staff/admin/people")).toBe(true);
  expect(canAccess("officer", "/staff/admin/people")).toBe(false);
  expect(canAccess("auditor", "/staff/admin")).toBe(false);
});

test("look-alike paths are not confused with real sections", () => {
  expect(canAccess("student", "/staffroom")).toBe(false);
  expect(canAccess("officer", "/students")).toBe(false);
});
