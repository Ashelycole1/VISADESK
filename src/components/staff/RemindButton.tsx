"use client";
import { useState, useTransition } from "react";
import { sendRemindersAction } from "@/app/staff/students/actions";

/** "Send 11 reminders" → "11 reminders queued" (brand-ui section 11). */
export function RemindButton({ ids, className }: { ids: string[]; className?: string }) {
  const [pending, start] = useTransition();
  const [said, setSaid] = useState<string | null>(null);
  const n = ids.length;
  if (said) return <p role="status" className="text-sm text-ink-2">{said}</p>;
  return (
    <button
      type="button"
      disabled={pending || !n}
      onClick={() =>
        start(async () => {
          const r = await sendRemindersAction(ids);
          setSaid(r.ok ? `${r.sent} ${r.sent === 1 ? "reminder" : "reminders"} queued` : r.error);
        })
      }
      className={className ?? "h-10 shrink-0 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover disabled:opacity-50"}
    >
      {pending ? "Queuing" : `Send ${n} ${n === 1 ? "reminder" : "reminders"}`}
    </button>
  );
}
