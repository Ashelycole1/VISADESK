"use client";
import { useState, useTransition } from "react";
import { enterExpiryAction } from "./pass-actions";

/** The student types the end date printed on their visa page (FR-17). */
export function PassEntry({ current }: { current: { expiry: string; verified: boolean } | null }) {
  const [editing, setEditing] = useState(!current);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (current?.verified) return null;
  if (!editing) {
    return (
      <p className="mt-3 rounded-lg bg-navy-50 px-3 py-2.5 text-sm text-ink-2">
        Not verified yet. The office checks this date against the photo of your visa page.{" "}
        <button type="button" onClick={() => setEditing(true)} className="font-medium text-navy underline underline-offset-4">
          Change the date
        </button>
      </p>
    );
  }
  return (
    <form
      className="mt-4 grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const expiry = String(new FormData(e.currentTarget).get("expiry"));
        start(async () => {
          const r = await enterExpiryAction(expiry);
          if (r.ok) {
            setError(null);
            setEditing(false);
          } else setError(r.error);
        });
      }}
    >
      <label htmlFor="pass-expiry" className="font-medium text-ink">
        End date on your visa page
      </label>
      <p className="-mt-1 text-sm text-ink-2">Look for “valid until” or “expiry” on the student pass in your passport.</p>
      <input
        id="pass-expiry"
        name="expiry"
        type="date"
        required
        defaultValue={current?.expiry}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "pass-expiry-error" : undefined}
        className="h-12 rounded-xl border border-line-2 px-3 text-ink"
      />
      {error && (
        <p id="pass-expiry-error" role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="h-12 flex-1 rounded-xl bg-navy font-medium text-white hover:bg-navy-hover disabled:opacity-60">
          {pending ? "Saving" : "Save end date"}
        </button>
        {current && (
          <button type="button" onClick={() => setEditing(false)} className="h-12 rounded-xl border border-line-2 px-4 font-medium text-ink">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
