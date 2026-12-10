/** Photo checks done on the phone before upload (TECHNICAL-DESIGN section 5). Pure: works on grayscale pixels. */

export const MIN_LONG_EDGE = 800;
export const MAX_LONG_EDGE = 1600;
export const DARK_BELOW = 60;
export const BLURRY_BELOW = 60;

/** Mean of 0–255 grayscale values. */
export function meanLuminance(gray: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  return gray.length ? sum / gray.length : 0;
}

/** Variance of the 4-neighbour Laplacian over the interior pixels: low means few sharp edges, i.e. blur. */
export function laplacianVariance(gray: Uint8ClampedArray, width: number, height: number): number {
  let n = 0;
  let sum = 0;
  let sumSq = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const l = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += l;
      sumSq += l * l;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Scales (width, height) down so the long edge is at most `max`, keeping the aspect ratio. Never upscales. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max) return { width, height };
  const k = max / long;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/** A refusal (too small) or warnings the student can override (too dark, blurry). */
export function checkPhoto(p: { width: number; height: number; luminance: number; sharpness: number }): {
  error: string | null;
  warnings: string[];
} {
  if (Math.max(p.width, p.height) < MIN_LONG_EDGE) {
    return { error: "This photo is too small to read. Move closer so the page fills the frame.", warnings: [] };
  }
  const warnings: string[] = [];
  if (p.luminance < DARK_BELOW) warnings.push("This photo looks too dark. Move to daylight or turn on a light, then retake it.");
  if (p.sharpness < BLURRY_BELOW) warnings.push("This photo looks blurry. Hold the phone still and retake it in good light.");
  return { error: null, warnings };
}

/** "4.2 MB" or "312 KB", for the before-and-after line under the preview. */
export function formatBytes(n: number): string {
  if (n >= 1_048_576) return `${(n / 1_048_576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
