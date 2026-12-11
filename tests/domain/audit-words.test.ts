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
  [{ action: "student.account_delete", meta: { photos: 3 } }, "Deleted their own account and 3 photos"],
  [{ action: "test.live", meta: null }, "Automated system check"],
  [{ action: "document.upload", meta: { docType: "student_id", page: 1, version: 2 } }, "Sent a document photo (version 2)"],
  [{ action: "document.view", meta: null }, "Opened a document photo"],
  [{ action: "document.approve", meta: null }, "Approved a document photo"],
  [{ action: "document.reject", meta: { reasons: ["blurry", "no_stamp"] } }, "Rejected a document photo: Blurry, No stamp"],
  [{ action: "document.undo", meta: null }, "Undid a photo decision"],
  [{ action: "document.approve_all", meta: { count: 3 } }, "Approved 3 waiting photos for a student"],
  [{ action: "note.add", meta: null }, "Added an office note"],
  [{ action: "pass.student_entry", meta: null }, "Entered their pass end date"],
  [{ action: "pass.verify", meta: null }, "Verified a pass end date"],
  [{ action: "pass.record", meta: null }, "Recorded a pass"],
  [{ action: "case.open", meta: null }, "Opened a renewal"],
  [{ action: "case.submit", meta: null }, "Recorded a renewal as submitted to immigration"],
  [{ action: "case.renew", meta: null }, "Recorded a pass as renewed"],
  [{ action: "case.close", meta: { reason: "Graduated" } }, "Closed a renewal: Graduated"],
  [{ action: "reminder.send", meta: { count: 3 } }, "Sent reminders to 3 students"],
  [{ action: "report.export", meta: { name: "Overstaying students", rows: 4 } }, "Downloaded Overstaying students (4 rows)"],
  [{ action: "settings.change", meta: { key: "Daily sending limit", from: "100", to: "150" } }, "Changed Daily sending limit from 100 to 150"],
  [{ action: "pass.edit", meta: null }, "pass.edit"],
])("%o reads as %s", (entry, words) => {
  expect(describeAudit(entry)).toBe(words);
});
