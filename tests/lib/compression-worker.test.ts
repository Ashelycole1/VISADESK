import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import pkg from "browser-image-compression/package.json";
import { COMPRESSION_WORKER } from "@/lib/photo/prepare";

test("the self-hosted compression worker matches the installed package version", () => {
  expect(COMPRESSION_WORKER).toBe(`/vendor/browser-image-compression-${pkg.version}.js`);
  expect(existsSync(`public${COMPRESSION_WORKER}`)).toBe(true);
});
