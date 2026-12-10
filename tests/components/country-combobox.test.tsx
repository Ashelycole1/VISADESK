// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { CountryCombobox } from "@/components/forms/CountryCombobox";

const countries = [
  { code: "KE", name: "Kenya", demonym: "Kenyan", feeExempt: true },
  { code: "NG", name: "Nigeria", demonym: "Nigerian", feeExempt: false },
  { code: "TZ", name: "Tanzania", demonym: "Tanzanian", feeExempt: true },
];

const setup = (defaultCode?: string) => {
  const user = userEvent.setup();
  const { container } = render(
    <form>
      <CountryCombobox countries={countries} name="nationalityCode" label="Nationality" defaultCode={defaultCode} />
    </form>,
  );
  const hidden = () => container.querySelector<HTMLInputElement>('input[name="nationalityCode"]')!;
  return { user, hidden };
};

test("typing a demonym and pressing Enter picks the country", async () => {
  const { user, hidden } = setup();
  await user.type(screen.getByRole("combobox", { name: "Nationality" }), "Kenyan");
  expect(screen.getByRole("option", { name: /Kenya/ })).toBeInTheDocument();
  await user.keyboard("{Enter}");
  expect(hidden().value).toBe("KE");
  expect(screen.getByRole("combobox")).toHaveValue("Kenya");
  expect(screen.getByText("No pass fee for students from Kenya.")).toBeInTheDocument();
});

test("arrow keys move through the matches", async () => {
  const { user, hidden } = setup();
  await user.type(screen.getByRole("combobox"), "ni"); // Nigeria (starts with), then Tanzania (contains)
  await user.keyboard("{ArrowDown}{Enter}");
  expect(hidden().value).toBe("TZ");
});

test("clicking an option picks it, and a fee-paying country shows no exemption", async () => {
  const { user, hidden } = setup();
  await user.click(screen.getByRole("combobox"));
  await user.click(screen.getByRole("option", { name: /Nigeria/ }));
  expect(hidden().value).toBe("NG");
  expect(screen.queryByText(/No pass fee/)).not.toBeInTheDocument();
});

test("a search with no match says so", async () => {
  const { user } = setup();
  await user.type(screen.getByRole("combobox"), "Uganda");
  expect(screen.getByText("No country matches “Uganda”. Ugandan citizens do not need a student pass.")).toBeInTheDocument();
});

test("a saved nationality is shown", () => {
  const { hidden } = setup("TZ");
  expect(screen.getByRole("combobox")).toHaveValue("Tanzania");
  expect(hidden().value).toBe("TZ");
});
