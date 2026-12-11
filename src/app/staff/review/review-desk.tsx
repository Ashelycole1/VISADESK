"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Columns2, ImageIcon, Maximize, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { REJECT_REASONS, rejectionText } from "@/domain/documents/review";
import { formatBytes } from "@/domain/documents/quality";
import type { Note, ReviewDetail } from "@/server/documents/review";
import { addNoteAction, approveAllAction, decideAction, undoAction } from "./actions";

type Props = {
  item: ReviewDetail & { waiting: string };
  url: string;
  previousUrl: string | null;
  notes: Note[];
  position: number | null;
  total: number;
  prevId: string | null;
  nextId: string | null;
  firstId: string | null;
  othersForStudent: number;
  canDecide: boolean;
};

type Toast = { text: string; undoId?: string };

const UNDO_MS = 8000;
const at = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });
const href = (id: string | null) => (id ? `/staff/review?id=${id}` : "/staff/review");

/** Review one photo: viewer, rules, decision with an 8-second undo (FR-22 to 26a). The toast outlives each photo. */
export function ReviewDesk({ desk }: { desk: Props | null }) {
  const router = useRouter();
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [toast]);

  async function undo(id: string) {
    setToast(null);
    const r = await undoAction(id);
    if (r.ok) router.push(href(id));
    else setToast({ text: r.error });
  }

  return (
    <>
      {desk ? <Desk key={desk.item.id} {...desk} onDone={setToast} /> : <Empty />}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-4 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
            <span>{toast.text}</span>
            {toast.undoId && (
              <button type="button" onClick={() => undo(toast.undoId!)} className="h-9 rounded-lg px-3 font-medium text-navy-100 underline underline-offset-4 hover:bg-white/10">
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Empty() {
  return (
    <section aria-label="Nothing to review" className="mt-6 max-w-2xl rounded-xl border border-line p-6">
      <div className="flex gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50">
          <ImageIcon aria-hidden="true" className="size-5 text-navy" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="font-medium text-ink">No photos waiting</h2>
          <p className="mt-1 text-ink-2">Every photo students have sent is reviewed. New ones appear here, oldest first.</p>
        </div>
      </div>
    </section>
  );
}

function Desk({ item, url, previousUrl, notes, position, total, prevId, nextId, othersForStudent, canDecide, onDone }: Props & { onDone: (t: Toast) => void }) {
  const router = useRouter();
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  const [compare, setCompare] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"reject" | "approveAll" | null>(null);
  const firstChip = useRef<HTMLButtonElement>(null);
  const decidable = canDecide && item.status === "uploaded";

  async function submit(input: Parameters<typeof decideAction>[1]) {
    if (busy) return;
    setBusy(true);
    const r = await decideAction(item.id, input);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onDone({ text: input.decision === "approve" ? "Approved" : "Rejected. The student is told what to fix.", undoId: item.id });
    router.push(href(nextId));
  }

  function reject() {
    if (!reasons.length) {
      setError("Choose a reason, so the student knows what to fix.");
      firstChip.current?.focus();
      return;
    }
    setAsking("reject");
  }

  async function approveAll() {
    setAsking(null);
    setBusy(true);
    const r = await approveAllAction(item.studentId);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onDone({ text: `Approved ${r.approved} photos for ${item.studentName}` });
    router.push(href(null));
  }

  // Keyboard: A approve, X reject, J/K next/previous, + − zoom, R rotate. Never while typing.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.closest("input, textarea, select") || t.isContentEditable))) return;
    const k = e.key.toLowerCase();
    if (k === "a" && decidable) void submit({ decision: "approve" });
    else if (k === "x" && decidable) reject();
    else if (k === "j" && nextId) router.push(href(nextId));
    else if (k === "k" && prevId) router.push(href(prevId));
    else if (k === "+" || k === "=") setZoom((z) => Math.min(4, z + 0.25));
    else if (k === "-") setZoom((z) => Math.max(0.5, z - 0.25));
    else if (k === "r") setTurn((r) => (r + 90) % 360);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    keys.current = onKey;
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const tool = "grid size-10 place-items-center rounded-lg text-ink-2 hover:bg-navy-50 aria-pressed:bg-navy-100 aria-pressed:text-navy";
  const photo = (src: string, alt: string) => (
    <div className="grid h-[44vh] min-h-72 place-items-center lg:h-[56vh] overflow-auto rounded-xl bg-navy-50">
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed link from the private bucket */}
      <img src={src} alt={alt} style={{ transform: `scale(${zoom}) rotate(${turn}deg)` }} className="max-h-full max-w-full object-contain transition-transform duration-150 motion-reduce:transition-none" />
    </div>
  );

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-2">
          {position ? (
            `${total} ${total === 1 ? "photo" : "photos"} waiting, oldest first. Compare each with the rule for that document, then approve or reject.`
          ) : (
            <>
              {item.status === "uploaded" ? "This photo is waiting for review." : "You are looking at a photo that is already reviewed."}{" "}
              {total > 0 ? (
                <a href={href(null)} className="font-medium text-navy underline underline-offset-4">
                  {`Back to the ${total} waiting`}
                </a>
              ) : (
                "Nothing else is waiting."
              )}
            </>
          )}
        </p>
        <div className="flex items-center gap-1">
          {position && <span className="mr-2 text-sm text-muted">{`${position} of ${total}`}</span>}
          <button type="button" disabled={!prevId} onClick={() => router.push(href(prevId))} className={`${tool} disabled:opacity-40`} aria-label="Previous photo">
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <button type="button" disabled={!nextId} onClick={() => router.push(href(nextId))} className={`${tool} disabled:opacity-40`} aria-label="Next photo">
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Photo">
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className={tool} aria-label="Zoom out">
              <ZoomOut aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} className={tool} aria-label="Zoom in">
              <ZoomIn aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => setTurn((r) => (r + 90) % 360)} className={tool} aria-label="Rotate">
              <RotateCw aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => (setZoom(1), setTurn(0))} className={tool} aria-label="Fit to screen">
              <Maximize aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
            {previousUrl && (
              <button type="button" onClick={() => setCompare((c) => !c)} aria-pressed={compare} className={`${tool} w-auto gap-2 px-3 text-sm font-medium`}>
                <Columns2 aria-hidden="true" className="size-5" strokeWidth={1.75} />
                Compare with previous
              </button>
            )}
          </div>
          {compare && previousUrl ? (
            <div className="grid gap-3 md:grid-cols-2">
              <figure>
                {photo(previousUrl, `Previous ${item.name} from ${item.studentName}`)}
                <figcaption className="mt-1.5 text-sm text-muted">Previous version</figcaption>
              </figure>
              <figure>
                {photo(url, `${item.name} from ${item.studentName}`)}
                <figcaption className="mt-1.5 text-sm text-muted">New version</figcaption>
              </figure>
            </div>
          ) : (
            photo(url, `${item.name} from ${item.studentName}`)
          )}
          <p className="mt-2 text-sm text-muted">
            {item.width && item.height ? `${item.width} × ${item.height} pixels, ` : ""}
            {formatBytes(item.sizeBytes)}, sent {at.format(new Date(item.uploadedAt))}
          </p>
        </section>

        <aside aria-label="Decision" className="grid content-start gap-5">
          <div>
            <span className="tag tag-amber">{item.waiting}</span>
            <h2 className="mt-2 font-display text-xl text-ink">{item.name}</h2>
            <p className="text-ink-2">
              {item.studentName}, {item.country}, {item.studentNumber}
            </p>
          </div>
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 rounded-xl border border-line p-4 text-sm">
            <dt className="text-muted">Must show</dt>
            <dd className="text-ink">{item.hint}</dd>
            <dt className="text-muted">Documents</dt>
            <dd className="text-ink">
              {item.approved} of {item.total} approved
            </dd>
            <dt className="text-muted">Student</dt>
            <dd className="text-ink">{item.isContinuing ? "Continuing" : "New"}</dd>
          </dl>

          {decidable ? (
            <div>
              <h3 className="font-medium text-ink">If you reject, choose a reason</h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {REJECT_REASONS.map((r, i) => {
                  const on = reasons.includes(r.code);
                  return (
                    <button
                      key={r.code}
                      ref={i === 0 ? firstChip : undefined}
                      type="button"
                      aria-pressed={on}
                      onClick={() => (setError(null), setReasons((rs) => (on ? rs.filter((c) => c !== r.code) : [...rs, r.code])))}
                      className="h-9 rounded-full border border-line-2 px-3.5 text-sm text-ink hover:bg-navy-50 aria-pressed:border-red aria-pressed:bg-red-bg aria-pressed:text-red"
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
              <label htmlFor="reject-note" className="mt-4 block text-sm font-medium text-ink">
                Note to the student (optional)
              </label>
              <textarea
                id="reject-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={500}
                className="mt-1.5 w-full rounded-lg border border-line-2 px-3 py-2 text-ink"
              />
              {error && (
                <p role="alert" className="mt-2 text-sm text-red">
                  {error}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button type="button" disabled={busy} onClick={reject} className="h-11 rounded-lg border border-red px-3 font-medium text-red hover:bg-red-bg disabled:opacity-50">
                  Reject with reason
                </button>
                <button type="button" disabled={busy} onClick={() => submit({ decision: "approve" })} className="h-11 rounded-lg bg-green px-3 font-medium text-white hover:opacity-90 disabled:opacity-50">
                  Approve
                </button>
              </div>
              <p className="mt-2.5 hidden text-sm text-muted lg:block">Keys: A approve, X reject, J and K next and previous, R rotate.</p>
              {othersForStudent > 0 && (
                <button type="button" disabled={busy} onClick={() => setAsking("approveAll")} className="mt-3 h-11 w-full rounded-lg border border-line-2 text-sm font-medium text-ink hover:bg-navy-50 disabled:opacity-50">
                  Approve all {othersForStudent + 1} waiting photos from {item.studentName.split(" ")[0]}
                </button>
              )}
            </div>
          ) : (
            <Decided item={item} canDecide={canDecide} />
          )}

          <Notes studentId={item.studentId} notes={notes} canAdd={canDecide} />
        </aside>
      </div>

      <ConfirmDialog
        open={asking === "reject"}
        title={`Send back ${item.name}?`}
        body={
          <>
            <p>{item.studentName.split(" ")[0]} will be emailed and asked for a new photo. They will read:</p>
            <p className="mt-2 rounded-lg bg-navy-50 px-3 py-2 text-ink">{rejectionText(reasons, note.trim() || null)}</p>
          </>
        }
        confirmLabel="Yes, send it back"
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={() => (setAsking(null), void submit({ decision: "reject", reasons, note: note.trim() }))}
      />
      <ConfirmDialog
        open={asking === "approveAll"}
        title={`Approve all ${othersForStudent + 1} photos from ${item.studentName}?`}
        body="Only do this after looking at each one. The student is emailed if this completes their list."
        confirmLabel="Approve all"
        tone="primary"
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={approveAll}
      />
    </div>
  );
}

const DECIDED: Record<string, { tag: string; label: string }> = {
  approved: { tag: "tag-green", label: "Approved" },
  rejected: { tag: "tag-red", label: "Sent back" },
  superseded: { tag: "tag-grey", label: "Replaced by a newer photo" },
};

/** What was decided about a photo that is no longer waiting, and by whom. */
function Decided({ item, canDecide }: { item: Props["item"]; canDecide: boolean }) {
  const d = DECIDED[item.status];
  if (!d) {
    return <p className="rounded-xl bg-navy-50 p-4 text-sm text-ink-2">Auditors can look at photos but not approve or reject them.</p>;
  }
  const reasons = item.rejectReasons?.length ? rejectionText(item.rejectReasons, item.rejectNote) : null;
  return (
    <div className="grid gap-2 rounded-xl bg-navy-50 p-4 text-sm text-ink-2">
      <span className={`tag ${d.tag} w-fit`}>{d.label}</span>
      {item.reviewedAt && (
        <p>
          {item.status === "superseded" ? (reasons ? "Sent back" : "Approved") : "Decided"} by {item.reviewedBy ?? "a staff member"}, {at.format(new Date(item.reviewedAt))}.
        </p>
      )}
      {reasons && <p className="text-ink">The student was told: {reasons}</p>}
      {!canDecide && <p>Auditors can look at photos but not approve or reject them.</p>}
    </div>
  );
}

function Notes({ studentId, notes, canAdd }: { studentId: string; notes: Note[]; canAdd: boolean }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await addNoteAction(studentId, body);
    if (!r.ok) return setError(r.error);
    setBody("");
    setError(null);
    router.refresh();
  }

  return (
    <section aria-labelledby="notes-h" className="border-t border-line pt-5">
      <h3 id="notes-h" className="font-medium text-ink">
        Office notes
      </h3>
      <p className="text-sm text-muted">Only staff see these.</p>
      {notes.length > 0 && (
        <ul className="mt-3 grid gap-3">
          {notes.map((n) => (
            <li key={n.id} className="text-sm">
              <p className="text-ink">{n.body}</p>
              <p className="text-muted">
                {n.author}, {at.format(new Date(n.at))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <form onSubmit={add} className="mt-3">
          <label htmlFor="note-body" className="sr-only">
            New office note
          </label>
          <textarea id="note-body" value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={2000} className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm text-ink" />
          {error && (
            <p role="alert" className="mt-1 text-sm text-red">
              {error}
            </p>
          )}
          <button type="submit" className="mt-2 h-10 rounded-lg border border-line-2 px-4 text-sm font-medium text-ink hover:bg-navy-50">
            Add note
          </button>
        </form>
      )}
    </section>
  );
}
