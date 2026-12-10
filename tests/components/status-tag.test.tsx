// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { StatusTag } from "@/components/status/StatusTag";
import { passStatus } from "@/domain/status/rules";

test("an expired pass shows a red tag with words, not colour alone", () => {
  render(<StatusTag status={passStatus("2026-12-31", "2027-01-01")} />);
  expect(screen.getByText("Expired 1 day ago").closest("span")).toHaveClass("tag-red");
});

test("no pass record shows a grey tag", () => {
  render(<StatusTag status={passStatus(null, "2027-01-01")} />);
  expect(screen.getByText(/no pass/i).closest("span")).toHaveClass("tag-grey");
});
