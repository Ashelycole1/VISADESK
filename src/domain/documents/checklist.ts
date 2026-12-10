import { DOCUMENT_TYPES } from "@/domain/policy";

/** One photo the student must provide: a document type and a page of it. */
export type Slot = { docType: string; label: string; hint: string; page: number; pages: number };

export type DocState = "missing" | "uploaded" | "approved" | "rejected";

export type UploadedDoc = {
  id: string;
  docType: string;
  page: number;
  version: number;
  status: "uploaded" | "approved" | "rejected" | "superseded";
  rejectReasons: string[] | null;
  rejectNote: string | null;
  uploadedAt: string;
};

export type ChecklistItem = Slot & { state: DocState; latest: UploadedDoc | null };

/** Every photo a student must provide (PRD FR-12, FR-13). */
export function requiredSlots(isContinuing: boolean): Slot[] {
  return DOCUMENT_TYPES.filter((d) => d.appliesTo === "all" || isContinuing).flatMap((d) =>
    Array.from({ length: d.pages }, (_, i) => ({ docType: d.code, label: d.label, hint: d.hint, page: i + 1, pages: d.pages })),
  );
}

/** Each slot's state from its latest non-superseded upload (PRD FR-11, FR-15a). */
export function checklist(slots: Slot[], docs: UploadedDoc[]): ChecklistItem[] {
  return slots.map((slot) => {
    const latest =
      docs
        .filter((d) => d.docType === slot.docType && d.page === slot.page && d.status !== "superseded")
        .sort((a, b) => b.version - a.version)[0] ?? null;
    const state: DocState = latest ? (latest.status as DocState) : "missing";
    return { ...slot, state, latest };
  });
}

/** Counts for the progress line; a rejected photo is not counted as sent. */
export function progress(items: ChecklistItem[]) {
  const n = (s: DocState) => items.filter((i) => i.state === s).length;
  return { total: items.length, sent: n("uploaded") + n("approved"), approved: n("approved"), retake: n("rejected"), missing: n("missing") };
}

/** "Admission letter, page 2"; single-page documents keep their plain name. */
export const slotName = (s: Pick<Slot, "label" | "page" | "pages">) => (s.pages > 1 ? `${s.label}, page ${s.page}` : s.label);
