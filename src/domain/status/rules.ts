/**
 * Student-pass rules. Pure functions, no I/O.
 * Dates are ISO strings (YYYY-MM-DD) in the Africa/Kampala calendar.
 * A pass is valid through its expiry day; overstay day 1 is the day after.
 */

export type Validity = "no_record" | "valid" | "watch" | "urgent" | "expired";

export type PassStatus = {
  validity: Validity;
  daysLeft: number | null;
  overstayDays: number;
  penaltyUsd: number;
};

const DAY_MS = 86_400_000;

const kampalaFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Kampala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Kampala as YYYY-MM-DD. */
export function kampalaToday(now: Date = new Date()): string {
  return kampalaFormat.format(now);
}

function utcMidnight(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcMidnight(to) - utcMidnight(from)) / DAY_MS);
}

export function passStatus(expiry: string | null, today: string, penaltyPerDay = 20): PassStatus {
  if (expiry === null) return { validity: "no_record", daysLeft: null, overstayDays: 0, penaltyUsd: 0 };
  const daysLeft = daysBetween(today, expiry);
  const overstayDays = Math.max(-daysLeft, 0);
  const validity: Validity =
    daysLeft < 0 ? "expired" : daysLeft <= 30 ? "urgent" : daysLeft <= 90 ? "watch" : "valid";
  return { validity, daysLeft, overstayDays, penaltyUsd: overstayDays * penaltyPerDay };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The plain-words label shown in tags and tables. */
export function validityLabel(s: PassStatus): string {
  switch (s.validity) {
    case "no_record":
      return "No pass recorded";
    case "expired":
      return `Expired ${plural(s.overstayDays, "day")} ago`;
    case "urgent":
      return s.daysLeft === 0 ? "Expires today" : `${plural(s.daysLeft!, "day")} left`;
    case "watch":
      return `Expires in ${plural(s.daysLeft!, "day")}`;
    case "valid":
      return "Valid";
  }
}
