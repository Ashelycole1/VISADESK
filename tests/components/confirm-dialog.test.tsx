// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";

test("asks first, and does nothing when the person cancels", async () => {
  const yes = vi.fn();
  render(
    <ConfirmButton title="Switch off Grace?" confirmLabel="Switch off" onConfirm={yes}>
      Switch off
    </ConfirmButton>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Switch off" }));
  const dialog = screen.getByRole("alertdialog", { name: "Switch off Grace?" });
  expect(dialog).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(yes).not.toHaveBeenCalled();
});

test("confirming runs the action once", async () => {
  const yes = vi.fn();
  render(
    <ConfirmButton title="Reject this photo?" confirmLabel="Yes, reject" onConfirm={yes}>
      Reject
    </ConfirmButton>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Reject" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, reject" }));
  expect(yes).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("inside a form, confirming submits that form", async () => {
  const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
  render(
    <form onSubmit={submit}>
      <ConfirmButton title="Close this renewal?" confirmLabel="Close renewal">
        Close
      </ConfirmButton>
    </form>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Close renewal" }));
  expect(submit).toHaveBeenCalledTimes(1);
});
