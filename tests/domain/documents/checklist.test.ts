import { expect, test } from "vitest";
import { checklist, requiredSlots, type UploadedDoc } from "@/domain/documents/checklist";

test("a new student needs 6 documents in 7 photos, with two admission letter pages", () => {
  const slots = requiredSlots(false);
  expect(slots).toHaveLength(7);
  expect(slots.filter((s) => s.docType === "admission_letter").map((s) => s.page)).toEqual([1, 2]);
  expect(slots.find((s) => s.docType === "exam_results")).toBeUndefined();
});

test("a continuing student also needs exam results", () => {
  expect(requiredSlots(true).map((s) => s.docType)).toContain("exam_results");
  expect(requiredSlots(true)).toHaveLength(8);
});

const doc = (over: Partial<UploadedDoc>): UploadedDoc => ({
  id: "d1",
  docType: "student_id",
  page: 1,
  version: 1,
  status: "uploaded",
  rejectReasons: null,
  rejectNote: null,
  uploadedAt: "2026-12-10T10:00:00Z",
  ...over,
});

test("each slot takes the latest non-superseded version", () => {
  const items = checklist(requiredSlots(false), [
    doc({ id: "old", status: "superseded", version: 1 }),
    doc({ id: "new", status: "approved", version: 2 }),
    doc({ id: "r", docType: "fees_statement", status: "rejected", rejectReasons: ["blurry"], rejectNote: "Retake in daylight" }),
  ]);
  expect(items.find((i) => i.docType === "student_id")).toMatchObject({ state: "approved", latest: { id: "new" } });
  expect(items.find((i) => i.docType === "fees_statement")).toMatchObject({
    state: "rejected",
    latest: { rejectReasons: ["blurry"], rejectNote: "Retake in daylight" },
  });
  expect(items.find((i) => i.docType === "passport_data")).toMatchObject({ state: "missing", latest: null });
});

test("uploads for slots that no longer apply are ignored", () => {
  const items = checklist(requiredSlots(false), [doc({ docType: "exam_results" })]);
  expect(items.some((i) => i.docType === "exam_results")).toBe(false);
});

test("progress counts photos sent, approved and to retake", async () => {
  const { progress } = await import("@/domain/documents/checklist");
  const items = checklist(requiredSlots(false), [
    doc({ id: "1", docType: "student_id", status: "approved" }),
    doc({ id: "2", docType: "visa_page", status: "uploaded" }),
    doc({ id: "3", docType: "fees_statement", status: "rejected" }),
  ]);
  expect(progress(items)).toEqual({ total: 7, sent: 2, approved: 1, retake: 1, missing: 4 });
});

test("a slot is named with its page only when the document has several", async () => {
  const { slotName } = await import("@/domain/documents/checklist");
  expect(slotName({ label: "Admission letter", page: 2, pages: 2 })).toBe("Admission letter, page 2");
  expect(slotName({ label: "Student ID card", page: 1, pages: 1 })).toBe("Student ID card");
});
