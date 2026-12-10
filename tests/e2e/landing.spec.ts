import { expect, test } from "@playwright/test";

test("signed-out visitors see the office notice with one way in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Keep your student pass current.");
  await expect(page.getByRole("table", { name: "What a late pass costs" })).toContainText("USD 1,800");
  await expect(page.getByRole("region", { name: "The rules" })).toContainText("Burundi, Kenya, Rwanda, South Sudan and Tanzania");
});

test("the main button opens sign-in", async ({ page }) => {
  await page.goto("/");
  await page.locator("#primary-sign-in").click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("home after sign-in needs a session", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in$/);
});
