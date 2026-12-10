import { expect, test } from "vitest";
import { checkPhoto, fitWithin, laplacianVariance, meanLuminance } from "@/domain/documents/quality";

const flat = (w: number, h: number, v: number) => new Uint8ClampedArray(w * h).fill(v);
const checker = (w: number, h: number) => Uint8ClampedArray.from({ length: w * h }, (_, i) => ((i % w) + Math.floor(i / w)) % 2 ? 255 : 0);

test("mean luminance of a grey image is its grey level", () => {
  expect(meanLuminance(flat(10, 10, 40))).toBe(40);
});

test("a flat image has no edges; a checkerboard is all edges", () => {
  expect(laplacianVariance(flat(20, 20, 128), 20, 20)).toBe(0);
  expect(laplacianVariance(checker(20, 20), 20, 20)).toBeGreaterThan(1000);
});

test("fitWithin keeps the aspect ratio and never upscales", () => {
  expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(fitWithin(1200, 900, 1600)).toEqual({ width: 1200, height: 900 });
});

test("a photo under 800 px on the long edge is refused", () => {
  expect(checkPhoto({ width: 640, height: 480, luminance: 120, sharpness: 200 })).toEqual({
    error: "This photo is too small to read. Move closer so the page fills the frame.",
    warnings: [],
  });
});

test("dark and blurry photos get warnings, not refusals", () => {
  expect(checkPhoto({ width: 1600, height: 1200, luminance: 40, sharpness: 20 })).toEqual({
    error: null,
    warnings: [
      "This photo looks too dark. Move to daylight or turn on a light, then retake it.",
      "This photo looks blurry. Hold the phone still and retake it in good light.",
    ],
  });
});

test("a good photo passes clean", () => {
  expect(checkPhoto({ width: 1600, height: 1200, luminance: 140, sharpness: 300 })).toEqual({ error: null, warnings: [] });
});

test("sizes read the way a phone shows them", async () => {
  const { formatBytes } = await import("@/domain/documents/quality");
  expect(formatBytes(4_404_019)).toBe("4.2 MB");
  expect(formatBytes(319_488)).toBe("312 KB");
  expect(formatBytes(900)).toBe("1 KB");
});
