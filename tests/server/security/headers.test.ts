import { expect, test } from "vitest";
import { securityHeaders } from "@/server/security/headers";

const get = (h: { key: string; value: string }[], k: string) => h.find((x) => x.key === k)?.value ?? "";
const directive = (csp: string, name: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? "";

test("the CSP allows only the app, the storage endpoint and Sentry", () => {
  const h = securityHeaders({ storage: "https://store.example.com/x", sentry: "https://o1.ingest.sentry.io" });
  const csp = get(h, "Content-Security-Policy");
  expect(directive(csp, "default-src")).toBe("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(directive(csp, "worker-src")).toBe("worker-src 'self' blob:");
  expect(directive(csp, "img-src")).toContain("https://store.example.com");
  expect(directive(csp, "connect-src")).toContain("https://store.example.com");
  expect(directive(csp, "connect-src")).toContain("https://o1.ingest.sentry.io");
  expect(csp).not.toContain("unsafe-eval");
});

test("no Sentry origin unless one is set; eval only in development", () => {
  const csp = get(securityHeaders({ dev: true }), "Content-Security-Policy");
  expect(csp).not.toContain("sentry");
  expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
});

test("the other security headers", () => {
  const h = securityHeaders({});
  expect(get(h, "Strict-Transport-Security")).toBe("max-age=63072000; includeSubDomains; preload");
  expect(get(h, "X-Content-Type-Options")).toBe("nosniff");
  expect(get(h, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  expect(get(h, "Permissions-Policy")).toBe("camera=(self), microphone=(), geolocation=()");
  expect(get(h, "X-Frame-Options")).toBe("DENY");
});

test("the photo pages may evaluate code, for the iPhone HEIC converter; nothing else changes", () => {
  const strict = get(securityHeaders({}), "Content-Security-Policy");
  const photos = get(securityHeaders({ photoConversion: true }), "Content-Security-Policy");
  expect(directive(photos, "script-src")).toBe("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
  expect(photos.replace(" 'unsafe-eval'", "")).toBe(strict);
});
