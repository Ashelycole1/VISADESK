import { daysBetween, passStatus } from "./rules";

export type CountdownTone = "valid" | "watch" | "urgent" | "expired" | "none";

export type Countdown = {
  tone: CountdownTone;
  /** The status in words; colour is never the only signal. */
  word: string;
  /** The big number on the card. */
  figure: string;
  unit: string;
  /** A second line, such as the penalty building up. */
  note: string | null;
  /** Share of the pass still to run, 0–1, or null when its length is unknown. */
  remaining: number | null;
};

const MONTH_DAYS = 365.25 / 12;

/** The student home card: days until the pass ends, or days late and the penalty so far. */
export function countdown(
  pass: { expiry: string | null; issue?: string | null; durationMonths?: number | null },
  today: string,
  penaltyPerDay = 20,
): Countdown {
  const s = passStatus(pass.expiry, today, penaltyPerDay);
  if (s.validity === "no_record" || pass.expiry === null) {
    return { tone: "none", word: "No end date yet", figure: "–", unit: "days left", note: null, remaining: null };
  }
  if (s.validity === "expired") {
    return {
      tone: "expired",
      word: "Expired",
      figure: String(s.overstayDays),
      unit: s.overstayDays === 1 ? "day late" : "days late",
      note: `USD ${s.penaltyUsd.toLocaleString("en-UG")} penalty so far`,
      remaining: 0,
    };
  }
  const left = s.daysLeft!;
  const total = pass.issue
    ? daysBetween(pass.issue, pass.expiry)
    : pass.durationMonths
      ? Math.round(pass.durationMonths * MONTH_DAYS)
      : null;
  const word = s.validity === "valid" ? "Valid" : s.validity === "watch" ? "Renew soon" : left === 0 ? "Ends today" : "Renew now";
  return {
    tone: s.validity,
    word,
    figure: String(left),
    unit: left === 1 ? "day left" : "days left",
    note: null,
    remaining: total && total > 0 ? Math.min(1, Math.max(0, left / total)) : null,
  };
}
