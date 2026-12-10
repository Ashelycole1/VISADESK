import type { progress } from "@/domain/documents/checklist";
import type { Validity } from "@/domain/status/rules";

/** The renewal workflow (FR-18, TECHNICAL-DESIGN section 7). */
export const CASE_STATUSES = ["not_started", "documents_pending", "under_review", "ready", "submitted", "renewed", "closed"] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

const LABELS: Record<CaseStatus, string> = {
  not_started: "Not started",
  documents_pending: "Documents pending",
  under_review: "Under review",
  ready: "Ready to submit",
  submitted: "Submitted to immigration",
  renewed: "Renewed",
  closed: "Closed",
};

export const caseLabel = (s: string) => LABELS[s as CaseStatus] ?? s;

/** Where an open case stands, from the student's photos. Submitted and later are set by staff only. */
export function autoCaseStatus(p: ReturnType<typeof progress>): "documents_pending" | "under_review" | "ready" {
  if (p.approved === p.total) return "ready";
  if (p.sent === p.total) return "under_review";
  return "documents_pending";
}

export const RUNWAY_GROUPS = [
  { key: "expired", label: "Expired" },
  { key: "d0_30", label: "0 to 30 days" },
  { key: "d31_60", label: "31 to 60 days" },
  { key: "d61_90", label: "61 to 90 days" },
  { key: "over90", label: "Over 90 days" },
  { key: "no_record", label: "No record" },
] as const;
export type RunwayGroup = (typeof RUNWAY_GROUPS)[number]["key"];

/** The expiry runway bucket for one student (FR-27). */
export function runwayGroup(validity: Validity, daysLeft: number | null): RunwayGroup {
  if (validity === "no_record" || daysLeft == null) return "no_record";
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 30) return "d0_30";
  if (daysLeft <= 60) return "d31_60";
  if (daysLeft <= 90) return "d61_90";
  return "over90";
}

/** Why a student needs the office now (FR-32). Empty when nothing is due. */
export function actionNeeded(s: {
  validity: Validity;
  daysLeft: number | null;
  caseStatus: string;
  passportWarning: boolean;
  oldestRejectionDays: number | null;
}): string[] {
  const out: string[] = [];
  const submitted = s.caseStatus === "submitted";
  if (s.validity === "expired" && !submitted) out.push("Pass expired, not yet submitted to immigration");
  if (s.validity === "urgent" && s.caseStatus === "not_started") {
    out.push(s.daysLeft === 0 ? "Ends today, no renewal started" : `Ends in ${s.daysLeft} days, no renewal started`);
  }
  if (s.oldestRejectionDays != null && s.oldestRejectionDays >= 7) out.push(`Rejected photo not re-sent for ${s.oldestRejectionDays} days`);
  if (s.passportWarning) out.push("Passport ends before the pass can be renewed");
  return out;
}

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** The factual opening line of a manual reminder (brand-ui section 11). */
export function reminderStatus(expiry: string | null, daysLeft: number | null): string {
  if (!expiry || daysLeft == null) return "The office does not have your pass end date yet.";
  if (daysLeft === 0) return `Your student pass ends today, ${shortDate(expiry)}.`;
  if (daysLeft < 0) return `Your student pass ended on ${shortDate(expiry)}, ${-daysLeft} ${daysLeft === -1 ? "day" : "days"} ago.`;
  return `Your student pass ends on ${shortDate(expiry)}, in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}.`;
}
