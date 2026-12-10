import { expect, test } from "@playwright/test";

for (const path of ["/staff", "/staff/queue", "/staff/admin/people", "/staff/admin/sign-in-problems", "/student", "/student/profile", "/student/documents"]) {
  test(`${path} needs a session`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
}

test("the email cron refuses callers without the secret", async ({ request }) => {
  const res = await request.get("/api/cron/outbox", { headers: { authorization: "Bearer wrong" } });
  expect(res.status()).toBe(404);
});

test("upload signing needs a session", async ({ request }) => {
  const res = await request.post("/api/uploads/sign", { data: {}, maxRedirects: 0 });
  expect(res.status()).not.toBe(200);
});
