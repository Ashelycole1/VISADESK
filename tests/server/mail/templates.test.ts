import { expect, test } from "vitest";
import { renderEmail } from "@/server/mail/templates";

const app = { appUrl: "https://visadesk.example" };

test("a rejection names the document, says why, and links to the documents page", () => {
  const m = renderEmail("doc_rejected", { name: "Amani", document: "Fees statement", reason: "The photo is blurry." }, app);
  expect(m.subject).toBe("[Visa Updates] Please retake your Fees statement photo");
  expect(m.text).toContain("Hello Amani,");
  expect(m.text).toContain("The photo is blurry.");
  expect(m.text).toContain("https://visadesk.example/student/documents");
  expect(m.html).toContain("https://visadesk.example/brand/cuu-crest-email.png");
  expect(m.html).toContain("#213769");
});

test("approval and all-approved emails", () => {
  expect(renderEmail("doc_approved", { name: "Amani", document: "Student ID card" }, app).subject).toBe(
    "[Visa Updates] Your Student ID card photo is approved",
  );
  const all = renderEmail("all_approved", { name: "Amani" }, app);
  expect(all.subject).toBe("[Visa Updates] All your documents are approved");
  expect(all.text).toContain("The office will now prepare your application");
});

test("student-supplied text is escaped in the HTML", () => {
  const m = renderEmail("doc_rejected", { name: "<b>x</b>", document: "Fees statement", reason: "a & b" }, app);
  expect(m.html).toContain("&lt;b&gt;x&lt;/b&gt;");
  expect(m.html).toContain("a &amp; b");
  expect(m.html).not.toContain("<b>x</b>");
});

test("case submitted, renewed and reminder emails", () => {
  const sub = renderEmail("case_submitted", { name: "Amani", date: "12 Dec 2026" }, app);
  expect(sub.subject).toBe("[Visa Updates] Your renewal is with Immigration");
  expect(sub.text).toContain("handed your application to Immigration on 12 Dec 2026");
  const ren = renderEmail("renewed", { name: "Amani", expiry: "11 Dec 2027" }, app);
  expect(ren.subject).toBe("[Visa Updates] Your student pass is renewed");
  expect(ren.text).toContain("Your new pass ends on 11 Dec 2027.");
  const rem = renderEmail("reminder", { name: "Amani", status: "Your student pass ends on 22 Jan 2027, in 30 days." }, app);
  expect(rem.subject).toBe("[Visa Updates] Please send your documents");
  expect(rem.text).toContain("Your student pass ends on 22 Jan 2027, in 30 days.");
  expect(rem.text).toContain("USD 20 for every day");
});
