// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { Sidebar } from "@/components/shell/Sidebar";
import { StudentHeader } from "@/components/shell/StudentHeader";
import { TabBar } from "@/components/shell/TabBar";

vi.mock("next/navigation", () => ({ usePathname: () => "/staff" }));

const officer = { id: "1", email: "o@cavendish.ac.ug", name: "Grace Akello", role: "officer" as const };
const admin = { ...officer, role: "admin" as const };

beforeEach(() => localStorage.clear());

test("the sidebar collapses, remembers it, and keeps labelled links", async () => {
  const user = userEvent.setup();
  render(<Sidebar user={officer} counts={{ queue: 23, review: 19 }} />);
  await user.click(screen.getByRole("button", { name: "Collapse menu" }));
  expect(localStorage.getItem("vd-side")).toBe("1");
  expect(screen.getByRole("link", { name: "Triage queue, 23 waiting" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Expand menu" })).toHaveAttribute("aria-expanded", "false");
});

test("the [ key toggles the sidebar", async () => {
  const user = userEvent.setup();
  render(<Sidebar user={officer} counts={{}} />);
  await user.keyboard("[[");
  expect(screen.getByRole("button", { name: "Expand menu" })).toBeInTheDocument();
});

test("only admins see the people and sign-in admin links", () => {
  const { unmount } = render(<Sidebar user={officer} counts={{}} />);
  expect(screen.queryByRole("link", { name: "People and roles" })).not.toBeInTheDocument();
  unmount();
  render(<Sidebar user={admin} counts={{}} />);
  expect(screen.getByRole("link", { name: "People and roles" })).toHaveAttribute("href", "/staff/admin/people");
  expect(screen.getByRole("link", { name: "Sign-in problems" })).toBeInTheDocument();
});

test("the overview link is marked as the current page", () => {
  render(<Sidebar user={officer} counts={{}} />);
  expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
});

test("the student header links the avatar to profile and settings", () => {
  render(<StudentHeader user={{ ...officer, role: "student" }} title="Hello, Grace" />);
  expect(screen.getByRole("link", { name: "Profile and settings" })).toHaveAttribute("href", "/student/profile");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hello, Grace");
});

test("the tab bar has the four student sections", () => {
  render(<TabBar />);
  expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Documents", "Messages", "Help"]);
});
