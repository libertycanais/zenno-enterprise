import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import HomePage from "../app/page";

describe("root application render", () => {
  it("renders the engineering shell heading and a link to the design preview", () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <HomePage />
      </ThemeProvider>,
    );
    expect(screen.getByRole("heading", { name: "Zenno Enterprise" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /design-system foundation preview/i })).toHaveAttribute(
      "href",
      "/design-preview",
    );
  });
});
