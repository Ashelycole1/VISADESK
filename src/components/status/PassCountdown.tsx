import Image from "next/image";
import type { Countdown, CountdownTone } from "@/domain/status/countdown";

const CARD: Record<CountdownTone, string> = {
  valid: "bg-navy",
  watch: "bg-navy",
  none: "bg-navy",
  urgent: "bg-amber",
  expired: "bg-red",
};

const longDate = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/**
 * The student's pass at a glance, read like a mobile-money balance: one big number (days left, or days late),
 * the status in words, and how much of the pass is left.
 */
export function PassCountdown({ c, expiry, verified }: { c: Countdown; expiry: string | null; verified: boolean }) {
  const percentLeft = c.remaining === null ? null : Math.round(c.remaining * 100);
  return (
    <section aria-labelledby="pass-h" className={`relative overflow-hidden rounded-3xl p-5 text-white ${CARD[c.tone]}`}>
      <Image
        src="/brand/cuu-crest.svg"
        alt=""
        width={160}
        height={160}
        loading="eager"
        className="pointer-events-none absolute -right-8 -bottom-10 h-40 w-auto opacity-[0.05]"
      />
      <div className="relative flex items-center justify-between gap-3">
        <h2 id="pass-h" className="text-sm text-white/80">
          Your student pass
        </h2>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
          {c.word}
        </p>
      </div>

      {c.tone === "none" ? (
        <p className="relative mt-5 font-display text-2xl leading-snug font-bold">When does your pass end?</p>
      ) : (
        <p className="relative mt-5 flex items-baseline gap-2">
          <span className="font-display text-[4rem] leading-none font-bold tracking-[-0.03em] tabular-nums">{c.figure}</span>
          <span className="text-lg text-white/85">{c.unit}</span>
        </p>
      )}
      {c.note && <p className="relative mt-2 font-medium">{c.note}</p>}

      {percentLeft !== null && c.tone !== "expired" && (
        <div className="relative mt-5">
          <div
            role="img"
            aria-label={`${percentLeft}% of your pass left`}
            className="h-2 overflow-hidden rounded-full bg-white/20"
          >
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(percentLeft, 2)}%` }} />
          </div>
        </div>
      )}

      <div className="relative mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/15 pt-4 text-sm">
        <p>{expiry ? `Ends ${longDate(expiry)}` : "Add the date from your visa page, below, and we count down for you"}</p>
        {expiry && <p className="text-white/80">{verified ? "Checked by the office" : "Not checked yet"}</p>}
      </div>
    </section>
  );
}
