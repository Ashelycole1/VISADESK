// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const find = vi.fn(async (q: string) => (q.length >= 2 ? [{ id: "s1", name: "Nia Okoro", number: "CU-1", country: "Nigeria" }, { id: "s2", name: "Nia Banda", number: "CU-2", country: "Malawi" }] : []));
vi.mock("@/app/staff/students/actions", () => ({ findStudentsAction: (q: string) => find(q) }));

import { CommandSearch } from "@/components/staff/CommandSearch";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

test("Ctrl+K opens the search; arrows and Enter open a student", async () => {
  const user = userEvent.setup();
  render(<CommandSearch />);
  await user.keyboard("{Control>}k{/Control}");
  const input = screen.getByRole("combobox", { name: "Find a student" });
  expect(document.activeElement).toBe(input);
  await user.type(input, "nia");
  expect(await screen.findByRole("option", { name: /Nia Banda/ })).toBeTruthy();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(push).toHaveBeenCalledWith("/staff/students/s2");
});

test("the button opens it too and says what it does", async () => {
  const user = userEvent.setup();
  render(<CommandSearch />);
  await user.click(screen.getByRole("button", { name: /Find a student/ }));
  expect(screen.getByRole("combobox", { name: "Find a student" })).toBeTruthy();
});
