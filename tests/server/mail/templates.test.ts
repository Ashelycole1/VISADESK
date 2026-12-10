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
