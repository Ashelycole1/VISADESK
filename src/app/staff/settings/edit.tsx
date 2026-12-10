"use client";
import { useState, useTransition } from "react";
import { setFeeExemptAction, updateSettingAction } from "./actions";

type Result = { ok: true } | { ok: false; error: string };
const field = "h-10 w-full min-w-0 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink";

function useSave() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const save = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setSaved(r.ok);
      setError(r.ok ? null : r.error);
      if (r.ok) after?.();
    });
  return { pending, error, saved, save, setSaved };
}

/** One value shown as text, with "Change" opening a small form in place. */
export function EditValue({ settingKey, label, value, input, hint }: { settingKey: string; label: string; value: string; input: string; hint?: string }) {
  const [open, setOpen] = useState(false);
  const { pending, error, saved, save, setSaved } = useSave();
  const id = `set-${settingKey}`;
  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-ink">{value}</span>
        <span className="flex items-center gap-3">
          {saved && (
            <span role="status" className="text-sm text-green">
              Saved
            </span>
          )}
          <button type="button" onClick={() => (setOpen(true), setSaved(false))} className="h-9 rounded-lg px-3 text-sm font-medium text-navy hover:bg-navy-50" aria-label={`Change ${label.toLowerCase()}`}>
            Change
          </button>
        </span>
      </div>
    );
  }
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("v"));
        save(() => updateSettingAction(settingKey, v), () => setOpen(false));
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input id={id} name="v" defaultValue={input} autoFocus aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} className={field} />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="h-9 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover disabled:opacity-50">
          {pending ? "Saving" : "Save"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg px-3 text-sm font-medium text-navy hover:bg-navy-50">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Ticks for the countries whose students pay no pass fee. */
export function EditFeeExempt({ countries, chosen }: { countries: { code: string; name: string }[]; chosen: string[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(chosen);
  const [q, setQ] = useState("");
  const { pending, error, saved, save, setSaved } = useSave();
  const names = countries.filter((c) => picked.includes(c.code)).map((c) => c.name);
  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-ink">{names.length ? names.join(", ") : "Every country pays the fee"}</span>
        <span className="flex items-center gap-3">
          {saved && (
            <span role="status" className="text-sm text-green">
              Saved
            </span>
          )}
          <button type="button" onClick={() => (setOpen(true), setSaved(false))} className="h-9 rounded-lg px-3 text-sm font-medium text-navy hover:bg-navy-50" aria-label="Change countries with no fee">
            Change
          </button>
        </span>
      </div>
    );
  }
  const shown = countries.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid gap-2">
      <label className="grid gap-1 text-sm text-muted">
        Find a country
        <input value={q} onChange={(e) => setQ(e.target.value)} className={field} />
      </label>
      <fieldset className="max-h-56 overflow-y-auto rounded-lg border border-line p-2">
        <legend className="sr-only">Countries with no pass fee</legend>
        {shown.map((c) => (
          <label key={c.code} className="flex min-h-9 items-center gap-2 rounded px-2 text-sm text-ink hover:bg-navy-50">
            <input
              type="checkbox"
              checked={picked.includes(c.code)}
              onChange={() => setPicked((p) => (p.includes(c.code) ? p.filter((x) => x !== c.code) : [...p, c.code]))}
              className="size-4 accent-navy"
            />
            {c.name}
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => save(() => setFeeExemptAction(picked), () => setOpen(false))} className="h-9 rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy-hover disabled:opacity-50">
          {pending ? "Saving" : `Save ${picked.length} ${picked.length === 1 ? "country" : "countries"}`}
        </button>
        <button type="button" onClick={() => (setPicked(chosen), setOpen(false))} className="h-9 rounded-lg px-3 text-sm font-medium text-navy hover:bg-navy-50">
          Cancel
        </button>
      </div>
    </div>
  );
}
