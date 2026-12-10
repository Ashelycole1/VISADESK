import { expect, test } from "vitest";
import { renderEmail } from "@/server/mail/templates";

const app = { appUrl: "https://visadesk.example" };

test("a rejection leads with the document and the reason, and links to the documents page", () => {
  const m = renderEmail("doc_rejected", { name: "Amani", document: "Fees statement", reason: "The photo is blurry." }, app);
  expect(m.subject).toBe("Retake your Fees statement photo");
  expect(m.text).toContain("Hello Amani,");
  expect(m.text).toContain("Fees statement: Sent back");
  expect(m.text).toContain("The photo is blurry.");
  expect(m.text).toContain("Retake the photo: https://visadesk.example/student/documents");
  expect(m.html).toContain("https://visadesk.example/brand/cuu-crest-email.png");
  expect(m.html).toContain("#213769");
  expect(m.html).toContain("Visa Desk");
});

test("every email has a hidden preview line and says why it was sent", () => {
  const m = renderEmail("doc_approved", { name: "Amani", document: "Student ID card" }, app);
  expect(m.html).toMatch(/display:none[^>]*>Your Student ID card photo is approved/);
  expect(m.text).toContain("You get this email because you use Visa Desk");
  expect(m.subject).not.toContain("[Visa Updates]");
});

test("renewal emails show where the student is on the way to a new pass", () => {
  const sub = renderEmail("case_submitted", { name: "Amani", date: "12 Dec 2026" }, app);
  expect(sub.subject).toBe("Your renewal is with Immigration");
  expect(sub.text).toContain("handed your application to Immigration on 12 Dec 2026");
  expect(sub.text).toContain("Where your renewal is: Photos sent, done. Checked by the office, done. With Immigration, now. Pass renewed, next.");
  const all = renderEmail("all_approved", { name: "Amani" }, app);
  expect(all.subject).toBe("All your documents are approved");
  expect(all.text).toContain("The office will now prepare your application");
});

test("approval, renewal and reminder emails", () => {
  expect(renderEmail("doc_approved", { name: "Amani", document: "Student ID card" }, app).subject).toBe("Your Student ID card photo is approved");
  const ren = renderEmail("renewed", { name: "Amani", expiry: "11 Dec 2027" }, app);
  expect(ren.subject).toBe("Your student pass is renewed until 11 Dec 2027");
  expect(ren.text).toContain("New end date: 11 Dec 2027");
  const rem = renderEmail("reminder", { name: "Amani", status: "Your student pass ends on 22 Jan 2027, in 30 days." }, app);
  expect(rem.subject).toBe("Your student pass ends soon: send your documents");
  expect(rem.text).toContain("Your student pass ends on 22 Jan 2027, in 30 days.");
  expect(rem.text).toContain("USD 20 for every day");
  expect(rem.text).toContain("1. Open Visa Desk on your phone.");
});

test("the sign-in code email puts the code first and says how long it lasts", () => {
  const m = renderEmail("sign_in_code", { code: "482913", minutes: 5 }, app);
  expect(m.subject).toBe("482913 is your Visa Desk sign-in code");
  expect(m.text).toContain("Your sign-in code: 482913");
  expect(m.text).toContain("It works for 5 minutes");
  expect(m.text).toContain("If you did not ask for this code, ignore this email");
  expect(m.text).not.toContain("Hello");
  expect(m.html).toContain("482913");
});

test("student-supplied text is escaped in the HTML", () => {
  const m = renderEmail("doc_rejected", { name: "<b>x</b>", document: "Fees statement", reason: "a & b" }, app);
  expect(m.html).toContain("&lt;b&gt;x&lt;/b&gt;");
  expect(m.html).toContain("a &amp; b");
  expect(m.html).not.toContain("<b>x</b>");
});
