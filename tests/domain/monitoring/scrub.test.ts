import { expect, test } from "vitest";
import { scrubEvent, scrubText } from "@/domain/monitoring/scrub";

test("emails, passport numbers and student numbers are removed from text", () => {
  expect(scrubText("No user amani@students.cavendish.ac.ug")).toBe("No user [email]");
  expect(scrubText("passport A12345678 expired")).toBe("passport [number] expired");
  expect(scrubText("student CU/2025/9999 missing")).toBe("student [student] missing");
  expect(scrubText("Failed after 3 attempts")).toBe("Failed after 3 attempts");
});

test("events lose the user, cookies, request body and headers, and their text is scrubbed", () => {
  const e = scrubEvent({
    message: "bad amani@x.ug",
    user: { email: "amani@x.ug", ip_address: "1.2.3.4" },
    request: { url: "https://v/staff", cookies: { a: "b" }, data: '{"email":"a@b.cd"}', headers: { cookie: "x", "user-agent": "Chrome", authorization: "t" } },
    exception: { values: [{ type: "Error", value: "No student for a@b.cd" }] },
    breadcrumbs: [{ message: "sent to z@y.ug" }],
  });
  expect(e.user).toBeUndefined();
  expect(e.request).toEqual({ url: "https://v/staff", headers: { "user-agent": "Chrome" } });
  expect(e.message).toBe("bad [email]");
  expect(e.exception!.values![0].value).toBe("No student for [email]");
  expect(e.breadcrumbs![0].message).toBe("sent to [email]");
});
