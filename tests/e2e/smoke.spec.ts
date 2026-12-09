import { expect, test } from "@playwright/test";

test("sign-in page is branded and accessible", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page).toHaveTitle("Sign in · Visa Desk");
  await expect(page.getByRole("img", { name: "Cavendish University Uganda" })).toBeVisible();
  const bg = await page.locator("[data-testid=brand-panel]").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg).toBe("rgb(33, 55, 105)");
});
