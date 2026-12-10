/** Which files a student may pick (PRD FR-7): photos only, refused on the phone with how to fix it. */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export const ACCEPT = PHOTO_TYPES.join(",");

export function isHeic(mime: string, name: string): boolean {
  return mime === "image/heic" || mime === "image/heif" || /\.(heic|heif)$/i.test(name);
}

export function fileTypeError(mime: string, name: string): string | null {
  if (PHOTO_TYPES.includes(mime) || isHeic(mime, name)) return null;
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) {
    return "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery.";
  }
  return "This file is not a photo. Take a photo of the page, or choose a JPG from your gallery.";
}
