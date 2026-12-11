// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
const decideAction = vi.fn();
const undoAction = vi.fn();
const approveAllAction = vi.fn();
const addNoteAction = vi.fn();
vi.mock("@/app/staff/review/actions", () => ({
  decideAction: (...a: unknown[]) => decideAction(...a),
  undoAction: (...a: unknown[]) => undoAction(...a),
  approveAllAction: (...a: unknown[]) => approveAllAction(...a),
  addNoteAction: (...a: unknown[]) => addNoteAction(...a),
}));

import { ReviewDesk } from "@/app/staff/review/review-desk";

beforeEach(() => {
  for (const f of [push, refresh, decideAction, undoAction, approveAllAction, addNoteAction]) f.mockReset();
  decideAction.mockResolvedValue({ ok: true });
  undoAction.mockResolvedValue({ ok: true });
});

const item = {
  id: "d1",
  name: "Proof of Registration",
  studentId: "s1",
  studentName: "Mohamed Abdi Hassan",
  studentNumber: "CU-2024-1187",
  country: "Somalia",
  uploadedAt: "2026-12-07T11:02:00Z",
  hint: "Current semester, stamped by the Registrar",
  width: 1600,
  height: 1200,
  sizeBytes: 325_632,
  previousId: null,
  approved: 6,
  total: 8,
  isContinuing: true,
  status: "uploaded",
  reviewedBy: null,
  reviewedAt: null,
  rejectReasons: null,
  rejectNote: null,
  waiting: "Waiting 3 days",
};
const props = {
  item,
  url: "https://bucket/d1",
  previousUrl: null,
  notes: [],
  position: 1,
  total: 19,
  prevId: null,
  nextId: "d2",
  firstId: "d1",
  othersForStudent: 0,
  canDecide: true,
};

test("shows the photo, the student and what the document must show", () => {
  render(<ReviewDesk desk={props} />);
  expect(screen.getByRole("img", { name: "Proof of Registration from Mohamed Abdi Hassan" })).toBeTruthy();
  expect(screen.getByText("Waiting 3 days")).toBeTruthy();
  expect(screen.getByText("Current semester, stamped by the Registrar")).toBeTruthy();
  expect(screen.getByText("1 of 19")).toBeTruthy();
});

test("rejecting without a reason asks for one and sends nothing", async () => {
  const user = userEvent.setup();
  render(<ReviewDesk desk={props} />);
  await user.click(screen.getByRole("button", { name: "Reject with reason" }));
  expect(screen.getByRole("alert").textContent).toBe("Choose a reason, so the student knows what to fix.");
  expect(decideAction).not.toHaveBeenCalled();
});

test("reject with a chosen reason, then move to the next photo with an undo", async () => {
  const user = userEvent.setup();
  render(<ReviewDesk desk={props} />);
  await user.click(screen.getByRole("button", { name: "No stamp" }));
  expect(screen.getByRole("button", { name: "No stamp" }).getAttribute("aria-pressed")).toBe("true");
  await user.type(screen.getByLabelText("Note to the student (optional)"), "Stamp is missing");
  await user.click(screen.getByRole("button", { name: "Reject with reason" }));
  expect(decideAction).not.toHaveBeenCalled();
  expect(screen.getByRole("alertdialog").textContent).toContain("Stamp is missing");
  await user.click(screen.getByRole("button", { name: "Yes, send it back" }));
  expect(decideAction).toHaveBeenCalledWith("d1", { decision: "reject", reasons: ["no_stamp"], note: "Stamp is missing" });
  expect(await screen.findByText("Rejected. The student is told what to fix.")).toBeTruthy();
  expect(push).toHaveBeenCalledWith("/staff/review?id=d2");
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(undoAction).toHaveBeenCalledWith("d1");
  expect(push).toHaveBeenLastCalledWith("/staff/review?id=d1");
});

test("the A key approves; keys are ignored while typing a note", async () => {
  const user = userEvent.setup();
  render(<ReviewDesk desk={props} />);
  await user.type(screen.getByLabelText("Note to the student (optional)"), "a");
  expect(decideAction).not.toHaveBeenCalled();
  await user.click(document.body);
  await user.keyboard("a");
  expect(decideAction).toHaveBeenCalledWith("d1", { decision: "approve" });
  expect(await screen.findByText("Approved")).toBeTruthy();
});

test("the undo offer disappears after 8 seconds", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<ReviewDesk desk={props} />);
  await user.click(screen.getByRole("button", { name: "Approve" }));
  expect(await screen.findByRole("button", { name: "Undo" })).toBeTruthy();
  await act(async () => void vi.advanceTimersByTime(8100));
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  vi.useRealTimers();
});

test("rotate turns the photo a quarter at a time", async () => {
  const user = userEvent.setup();
  render(<ReviewDesk desk={props} />);
  await user.click(screen.getByRole("button", { name: "Rotate" }));
  expect((screen.getByRole("img", { name: /Proof of Registration/ }) as HTMLElement).style.transform).toContain("rotate(90deg)");
});

test("auditors see the photo but cannot decide", () => {
  render(<ReviewDesk desk={{ ...props, canDecide: false }} />);
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  expect(screen.getByText("Auditors can look at photos but not approve or reject them.")).toBeTruthy();
});

test("the undo offer survives reviewing the last photo", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<ReviewDesk desk={{ ...props, total: 1, nextId: null }} />);
  expect(screen.getByText("1 photo waiting, oldest first. Compare each with the rule for that document, then approve or reject.")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Approve" }));
  expect(push).toHaveBeenCalledWith("/staff/review");
  rerender(<ReviewDesk desk={null} />);
  expect(screen.getByText("No photos waiting")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
});

test("a photo reviewed earlier still opens, with who sent it back and why", () => {
  render(
    <ReviewDesk
      desk={{
        ...props,
        position: null,
        total: 0,
        item: { ...item, status: "rejected", reviewedBy: "Grace Akello", reviewedAt: "2026-12-08T09:30:00Z", rejectReasons: ["blurry"], rejectNote: null },
      }}
    />,
  );
  expect(screen.getByRole("img", { name: /Proof of Registration/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  expect(screen.getByText("Sent back")).toBeTruthy();
  expect(screen.getByText(/Decided by Grace Akello/)).toBeTruthy();
  expect(screen.getByText(/The student was told:/).textContent?.toLowerCase()).toContain("blurry");
});
