"use client";
import { useId, useMemo, useRef, useState } from "react";
import { filterCountries, type Country } from "@/domain/student/profile";

const MAX_SHOWN = 50;

/**
 * Nationality picker over every country (PRD FR-5): type a name, demonym or code, pick with the
 * keyboard or a tap. The chosen code goes in a hidden input named `name`.
 */
export function CountryCombobox({
  countries,
  name,
  label,
  defaultCode,
  error,
}: {
  countries: Country[];
  name: string;
  label: string;
  defaultCode?: string;
  error?: string;
}) {
  const id = useId();
  const initial = countries.find((c) => c.code === defaultCode);
  const [query, setQuery] = useState(initial?.name ?? "");
  const [chosen, setChosen] = useState<Country | undefined>(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const matches = useMemo(
    () => filterCountries(countries, chosen && query === chosen.name ? "" : query).slice(0, MAX_SHOWN),
    [countries, query, chosen],
  );

  const pick = (c: Country) => {
    setChosen(c);
    setQuery(c.name);
    setOpen(false);
  };

  const move = (to: number) => {
    const next = Math.max(0, Math.min(matches.length - 1, to));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView?.({ block: "nearest" });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else move(active + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(active - 1);
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (matches[active]) pick(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const showEmpty = open && query.trim() !== "" && matches.length === 0;

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input type="hidden" name={name} value={chosen?.code ?? ""} />
      <input
        id={`${id}-input`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${id}-opt-${matches[active].code}` : undefined}
        aria-describedby={[hintId, error ? errorId : ""].filter(Boolean).join(" ")}
        aria-invalid={error ? true : undefined}
        autoComplete="off"
        value={query}
        placeholder="Start typing, for example Kenya"
        onChange={(e) => {
          setQuery(e.target.value);
          setChosen(undefined);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        className={`mt-1.5 h-12 w-full rounded-lg border bg-white px-3.5 text-base text-ink ${error ? "border-red" : "border-line-2"}`}
      />
      <p id={hintId} className="mt-1.5 text-sm text-muted">
        The country of the passport you entered Uganda on.
      </p>
      {chosen?.feeExempt && <p className="mt-1 text-sm font-medium text-green">No pass fee for students from {chosen.name}.</p>}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red">
          {error}
        </p>
      )}
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open || matches.length === 0}
        className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-line bg-white py-1 shadow-lg"
      >
        {matches.map((c, i) => (
          <li
            key={c.code}
            id={`${id}-opt-${c.code}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(c)}
            onMouseEnter={() => setActive(i)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3.5 text-ink ${i === active ? "bg-navy-50" : ""}`}
          >
            <span>
              {c.name}
              {c.demonym && <span className="text-muted"> · {c.demonym}</span>}
            </span>
            {c.feeExempt && <span className="text-xs text-green">No fee</span>}
          </li>
        ))}
      </ul>
      {showEmpty && (
        <p role="status" className="mt-1 text-sm text-ink-2">
          No country matches “{query.trim()}”. Ugandan citizens do not need a student pass.
        </p>
      )}
    </div>
  );
}
