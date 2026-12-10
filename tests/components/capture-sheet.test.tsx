// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const preparePhoto = vi.fn();
vi.mock("@/lib/photo/prepare", () => ({ preparePhoto: (f: File) => preparePhoto(f) }));
const sendPhoto = vi.fn();
vi.mock("@/lib/photo/send", () => ({ sendPhoto: (...a: unknown[]) => sendPhoto(...a) }));

import { CaptureSheet } from "@/app/student/documents/capture-sheet";

beforeAll(() => {
  // jsdom has <dialog> but not its modal methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
});

beforeEach(() => {
  refresh.mockReset();
  preparePhoto.mockReset();
  sendPhoto.mockReset();
});

const slot = { docType: "admission_letter", label: "Admission letter", hint: "Both pages", page: 2, pages: 2 };
const photo = { blob: new Blob(["x"]), width: 1600, height: 1200, originalBytes: 4_404_019, finalBytes: 319_488, sha256: "a".repeat(64), warnings: [] as string[] };

async function pick(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Add photo of Admission letter, page 2" }));
  await user.upload(screen.getByLabelText("Choose from gallery"), new File(["x"], "a.jpg", { type: "image/jpeg" }));
}

test("a good photo previews with its sizes, then sends and refreshes the list", async () => {
  preparePhoto.mockResolvedValue({ ok: true, photo });
  sendPhoto.mockResolvedValue({ ok: true });
  const user = userEvent.setup();
  render(<CaptureSheet slot={slot} action="add" />);
  await pick(user);
  expect(await screen.findByText("4.2 MB → 312 KB")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Your photo of Admission letter, page 2" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Use this photo" }));
  expect(sendPhoto).toHaveBeenCalledWith("admission_letter", 2, photo);
  expect(refresh).toHaveBeenCalled();
});

test("warnings offer Retake or Use anyway", async () => {
  preparePhoto.mockResolvedValue({ ok: true, photo: { ...photo, warnings: ["This photo looks blurry. Hold the phone still and retake it in good light."] } });
  const user = userEvent.setup();
  render(<CaptureSheet slot={slot} action="add" />);
  await pick(user);
  expect(await screen.findByText("This photo looks blurry. Hold the phone still and retake it in good light.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Use anyway" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Retake" }));
  expect(screen.getByLabelText("Take photo")).toBeTruthy();
});

test("a refused file says why and lets the student try again", async () => {
  preparePhoto.mockResolvedValue({ ok: false, error: "This is a PDF. Take a photo of the page instead, or choose a JPG from your gallery." });
  const user = userEvent.setup();
  render(<CaptureSheet slot={slot} action="add" />);
  await pick(user);
  expect((await screen.findByRole("alert")).textContent).toContain("This is a PDF.");
  expect(screen.getByLabelText("Take photo")).toBeTruthy();
});

test("a failed send keeps the photo so the student can try again", async () => {
  preparePhoto.mockResolvedValue({ ok: true, photo });
  sendPhoto.mockResolvedValue({ ok: false, error: "The photo did not send. Check your internet connection and try again." });
  const user = userEvent.setup();
  render(<CaptureSheet slot={slot} action="add" />);
  await pick(user);
  await user.click(await screen.findByRole("button", { name: "Use this photo" }));
  expect((await screen.findByRole("alert")).textContent).toContain("did not send");
  expect(screen.getByRole("button", { name: "Use this photo" })).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
});
