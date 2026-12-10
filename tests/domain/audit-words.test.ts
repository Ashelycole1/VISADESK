import { expect, test } from "vitest";
import { describeAudit } from "@/domain/audit-words";

test.each([
  [{ action: "auth.signin", meta: { session: "s" } }, "Signed in"],
  [{ action: "auth.refused", meta: { email: "kid@gmail.com", reason: "domain" } }, "Sign-in refused for kid@gmail.com: personal email"],
  [{ action: "auth.refused", meta: { email: "old@cavendish.ac.ug", reason: "inactive" } }, "Sign-in refused for old@cavendish.ac.ug: account switched off"],
  [{ action: "staff.create", meta: { role: "officer" } }, "Added a staff account as officer"],
  [{ action: "staff.role", meta: { from: "officer", to: "auditor" } }, "Changed a role from officer to auditor"],
  [{ action: "staff.active", meta: { from: true, to: false } }, "Switched an account off"],
  [{ action: "staff.active", meta: { from: false, to: true } }, "Switched an account on"],
  [{ action: "student.verify", meta: null }, "Confirmed a student"],
  [{ action: "student.profile", meta: { linked: false } }, "Saved their student profile"],
  [{ action: "test.live", meta: null }, "Automated system check"],
  [{ action: "pass.edit", meta: null }, "pass.edit"],
])("%o reads as %s", (entry, words) => {
  expect(describeAudit(entry)).toBe(words);
});
