"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { findStudentsAction } from "@/app/staff/students/actions";

type Hit = { id: string; name: string; number: string; country: string };

/** Ctrl+K (or Cmd+K): jump to any student by name, number, email or country. */
export function CommandSearch() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);

  function open() {
    dialog.current?.showModal();
    input.current?.focus();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      const found = q.trim().length >= 2 ? await findStudentsAction(q) : [];
      setHits(found);
      setActive(0);
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  function go(hit: Hit | undefined) {
    if (!hit) return;
    dialog.current?.close();
    router.push(`/staff/students/${hit.id}`);
  }

  return (
    <>
      <button type="button" onClick={open} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-2 bg-white px-3 text-sm text-ink-2 hover:bg-navy-50">
        <Search aria-hidden="true" className="size-4" strokeWidth={2} />
        Find a student
        <kbd className="rounded border border-line-2 px-1.5 font-sans text-xs text-muted">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Find a student"
        onClose={() => setQ("")}
        className="m-auto mt-[12vh] w-[min(36rem,calc(100%-2rem))] rounded-xl bg-white p-0 text-ink shadow-xl backdrop:bg-navy-deep/50"
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search aria-hidden="true" className="size-5 text-muted" strokeWidth={1.75} />
          <input
            ref={input}
            role="combobox"
            aria-label="Find a student"
            aria-expanded={hits.length > 0}
            aria-controls="find-results"
            aria-activedescendant={hits[active] ? `hit-${hits[active].id}` : undefined}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, hits.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(hits[active]);
              }
            }}
            placeholder="Name, student number, email or country"
            className="h-14 flex-1 bg-transparent outline-none"
          />
        </div>
        <ul id="find-results" role="listbox" aria-label="Students" className="max-h-80 overflow-y-auto p-2">
          {hits.map((h, i) => (
            <li
              key={h.id}
              id={`hit-${h.id}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(h)}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 aria-selected:bg-navy-50"
            >
              <span className="font-medium text-ink">{h.name}</span>
              <span className="text-sm text-muted">
                {h.country}, {h.number}
              </span>
            </li>
          ))}
          {q.trim().length >= 2 && hits.length === 0 && <li className="px-3 py-2.5 text-sm text-ink-2">No student matches “{q.trim()}”.</li>}
          {q.trim().length < 2 && <li className="px-3 py-2.5 text-sm text-muted">Type at least two letters.</li>}
        </ul>
      </dialog>
    </>
  );
}
