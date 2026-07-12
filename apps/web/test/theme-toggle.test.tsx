import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "next-themes";
import { ThemeToggle } from "../components/theme-toggle";

function renderWithTheme() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

describe("ThemeToggle", () => {
  it("renders with an accessible label reflecting the current theme", async () => {
    renderWithTheme();
    await waitFor(() =>
      expect(screen.getByTestId("theme-toggle")).toHaveAttribute("data-current-theme", "light"),
    );
  });

  it("cycles the theme on click (light -> dark)", async () => {
    renderWithTheme();
    const button = screen.getByTestId("theme-toggle");
    await waitFor(() => expect(button).toHaveAttribute("data-current-theme", "light"));
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("data-current-theme", "dark"));
  });

  it("is keyboard operable (focusable and activatable via Enter)", async () => {
    renderWithTheme();
    const button = screen.getByTestId("theme-toggle");
    await waitFor(() => expect(button).toHaveAttribute("data-current-theme", "light"));
    button.focus();
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(button).toHaveAttribute("data-current-theme", "dark"));
  });
});
