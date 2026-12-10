import { expect, test } from "@playwright/test";

for (const path of ["/staff", "/staff/queue", "/staff/admin/people", "/staff/admin/sign-in-problems", "/student", "/student/profile", "/student/documents"]) {
  test(`${path} needs a session`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
}
