import imageCompression from "browser-image-compression";

/** Copy of node_modules/browser-image-compression/dist/browser-image-compression.js; update with the package. */
export const COMPRESSION_WORKER = "/vendor/browser-image-compression-2.0.2.js";
import { fileTypeError, isHeic } from "@/domain/documents/file-type";
import { checkPhoto, fitWithin, laplacianVariance, meanLuminance } from "@/domain/documents/quality";

export type PreparedPhoto = {
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  finalBytes: number;
  sha256: string;
  warnings: string[];
};

type Result = { ok: true; photo: PreparedPhoto } | { ok: false; error: string };

const CANNOT_OPEN = "We could not open this photo. Take it again, or choose a JPG from your gallery.";
const CANNOT_OPEN_HEIC =
  "We could not open this iPhone photo. Set the camera to Most Compatible (Settings, Camera, Formats), or take a screenshot of the photo and choose that.";

/** Opens the picked file, converting HEIC where the browser cannot read it (TECHNICAL-DESIGN section 5, step 2). */
async function decode(file: File): Promise<{ source: Blob; bitmap: ImageBitmap } | null> {
  try {
    return { source: file, bitmap: await createImageBitmap(file, { imageOrientation: "from-image" }) };
  } catch {
    if (!isHeic(file.type, file.name)) return null;
    try {
      const heic2any = (await import("heic2any")).default;
      const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
      const jpg = Array.isArray(out) ? out[0] : out;
      return { source: jpg, bitmap: await createImageBitmap(jpg) };
    } catch {
      return null;
    }
  }
}

/** Luminance and sharpness from a 400 px grayscale copy. */
function measure(bitmap: ImageBitmap): { luminance: number; sharpness: number } {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, 400);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { luminance: 128, sharpness: 1000 };
  ctx.drawImage(bitmap, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return { luminance: meanLuminance(gray), sharpness: laplacianVariance(gray, width, height) };
}

async function sha256(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Everything that happens on the phone before a photo is sent: check, shrink to JPEG, strip metadata, hash. */
export async function preparePhoto(file: File): Promise<Result> {
  const typeError = fileTypeError(file.type, file.name);
  if (typeError) return { ok: false, error: typeError };

  const decoded = await decode(file);
  if (!decoded) return { ok: false, error: isHeic(file.type, file.name) ? CANNOT_OPEN_HEIC : CANNOT_OPEN };
  const { source, bitmap } = decoded;

  const check = checkPhoto({ width: bitmap.width, height: bitmap.height, ...measure(bitmap) });
  bitmap.close();
  if (check.error) return { ok: false, error: check.error };

  // Re-drawing on a canvas drops EXIF and GPS data (preserveExif is off by default).
  const asFile = source instanceof File ? source : new File([source], "photo.jpg", { type: "image/jpeg" });
  const blob = await imageCompression(asFile, {
    maxSizeMB: 0.4,
    maxWidthOrHeight: 1600,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    useWebWorker: true,
    // The worker loads the library from Visa Desk itself, not a CDN: the CSP allows only our own scripts.
    libURL: `${window.location.origin}${COMPRESSION_WORKER}`,
  });
  const final = await createImageBitmap(blob);
  const { width, height } = final;
  final.close();

  return {
    ok: true,
    photo: { blob, width, height, originalBytes: file.size, finalBytes: blob.size, sha256: await sha256(blob), warnings: check.warnings },
  };
}
