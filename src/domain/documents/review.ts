/** Why staff send a photo back, as chips for staff and as words for the student (FR-24). */
export const REJECT_REASONS = [
  { code: "blurry", label: "Blurry", student: "the photo is blurry" },
  { code: "cut_off", label: "Page cut off", student: "part of the page is cut off" },
  { code: "wrong_document", label: "Wrong document", student: "this is not the right document" },
  { code: "no_stamp", label: "No stamp", student: "the stamp cannot be seen" },
  { code: "out_of_date", label: "Out of date", student: "the document is out of date" },
  { code: "too_dark", label: "Too dark", student: "the photo is too dark" },
] as const;

export type RejectCode = (typeof REJECT_REASONS)[number]["code"];

export const isRejectCode = (c: string): c is RejectCode => REJECT_REASONS.some((r) => r.code === c);

/** "Part of the page is cut off, and the stamp cannot be seen." plus the officer's own words. */
export function rejectionText(codes: readonly string[], note: string | null): string {
  const parts = codes.flatMap((c) => REJECT_REASONS.filter((r) => r.code === c).map((r) => r.student));
  const reasons = parts.length ? parts.join(", and ") : "";
  const sentence = reasons ? `${reasons.charAt(0).toUpperCase()}${reasons.slice(1)}.` : "";
  const extra = (note ?? "").trim();
  return [sentence, extra].filter(Boolean).join(" ");
}

/** "Waiting 3 days", for the review queue (FR-22). */
export function waitingFor(uploadedAt: string, now: Date): string {
  const mins = Math.floor((now.getTime() - new Date(uploadedAt).getTime()) / 60_000);
  const unit = (n: number, w: string) => `Waiting ${n} ${w}${n === 1 ? "" : "s"}`;
  if (mins >= 1440) return unit(Math.floor(mins / 1440), "day");
  if (mins >= 60) return unit(Math.floor(mins / 60), "hour");
  if (mins >= 1) return unit(mins, "minute");
  return "Waiting under a minute";
}
