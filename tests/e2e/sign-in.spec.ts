import { expect, test } from "@playwright/test";

test("signed-out visitors are sent to sign-in", async ({ page }) => {
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("a personal email is refused before any code is sent", async ({ page }) => {
  const otpRequests: string[] = [];
  page.on("request", (r) => r.url().includes("/api/auth/") && r.method() === "POST" && otpRequests.push(r.url()));
  await page.goto("/sign-in");
  await page.getByLabel("University email").fill("someone@gmail.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Use your Cavendish university email.");
  expect(otpRequests).toEqual([]);
});

test("a refusal reason from the server is shown in plain words", async ({ page }) => {
  await page.goto("/sign-in?error=inactive");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Your account is switched off. Contact the Dean of Students office.");
});
