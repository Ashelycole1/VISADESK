import { expect, test } from "@playwright/test";

/** A phone on a slow 3G connection: about 400 kbps down and 400 ms latency (Chromium only). */
test("the landing page and sign-in load on slow 3G", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "network throttling uses the Chrome DevTools Protocol");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  const start = Date.now();
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 8000 });
  expect(Date.now() - start).toBeLessThan(8000);
  await page.goto("/sign-in", { waitUntil: "commit" });
  await expect(page.getByLabel(/university email/i)).toBeVisible({ timeout: 8000 });
});

test("the security headers are sent", async ({ request }) => {
  const res = await request.get("/sign-in");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(res.headers()["strict-transport-security"]).toContain("max-age=63072000");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});

test("the install manifest and offline page are served", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.short_name).toBe("Visa Desk");
  expect((await request.get("/offline.html")).ok()).toBe(true);
  expect((await request.get("/sw.js")).ok()).toBe(true);
});
