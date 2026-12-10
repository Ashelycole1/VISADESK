import { expect, test } from "vitest";
import manifest from "@/app/manifest";

test("the install manifest uses the brand values", () => {
  const m = manifest();
  expect(m).toMatchObject({ name: "Cavendish Visa Desk", short_name: "Visa Desk", theme_color: "#213769", background_color: "#213769", display: "standalone", start_url: "/home" });
  expect(m.icons).toEqual([
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]);
});
