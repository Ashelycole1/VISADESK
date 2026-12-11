// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Avatar } from "@/components/ui/Avatar";

test("without a photo, a named placeholder holds its place", () => {
  render(<Avatar name="Amani Wanjiru" />);
  expect(screen.getByRole("img", { name: "No photo of Amani Wanjiru yet" })).toBeTruthy();
});

test("with a photo, it shows the photo", () => {
  render(<Avatar name="Amani Wanjiru" src="https://bucket/p.jpg" />);
  expect(screen.getByRole("img", { name: "Photo of Amani Wanjiru" }).getAttribute("src")).toBe("https://bucket/p.jpg");
});
