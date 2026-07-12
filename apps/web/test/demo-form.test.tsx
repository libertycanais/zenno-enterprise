import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DemoForm } from "../app/design-preview/demo-form";

describe("DemoForm (React Hook Form + Zod wiring)", () => {
  it("shows a validation error for an empty submission", async () => {
    render(<DemoForm />);
    await userEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/at least one character/i);
  });

  it("accepts a valid value and echoes it back", async () => {
    render(<DemoForm />);
    await userEvent.type(screen.getByLabelText(/demo query/i), "button");
    await userEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(await screen.findByTestId("demo-form-result")).toHaveTextContent("button");
  });
});
