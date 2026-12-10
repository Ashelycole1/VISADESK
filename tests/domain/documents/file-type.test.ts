import { expect, test } from "vitest";
import { fileTypeError, isHeic } from "@/domain/documents/file-type";

test.each([
  ["image/jpeg", "a.jpg"],
  ["image/png", "a.png"],
  ["image/webp", "a.webp"],
  ["image/heic", "IMG_1.HEIC"],
  ["", "IMG_2.heif"],
])("%s %s is accepted", (mime, name) => {
  expect(fileTypeError(mime, name)).toBeNull();
});

test("a PDF gets the take-a-photo message", () => {
  expect(fileTypeError("application/pdf", "letter.pdf")).toBe(
    "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery.",
  );
});

test("other files are refused", () => {
  expect(fileTypeError("application/msword", "a.doc")).toBe(
    "This file is not a photo. Take a photo of the page, or choose a JPG from your gallery.",
  );
});

test("HEIC is spotted by type or by name", () => {
  expect(isHeic("image/heic", "x")).toBe(true);
  expect(isHeic("", "x.HEIF")).toBe(true);
  expect(isHeic("image/jpeg", "x.jpg")).toBe(false);
});
