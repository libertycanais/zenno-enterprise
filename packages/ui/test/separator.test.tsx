import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Separator } from "../src/primitives/Separator";
import { Skeleton } from "../src/primitives/Skeleton";

describe("Separator", () => {
  it("exposes the separator role with orientation", () => {
    render(<Separator orientation="vertical" />);
    const el = screen.getByRole("separator");
    expect(el).toHaveAttribute("aria-orientation", "vertical");
  });
});

describe("Skeleton", () => {
  it("announces a loading status accessibly", () => {
    render(<Skeleton />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });

  it("disables its animation under reduced motion", () => {
    render(<Skeleton />);
    expect(screen.getByRole("status")).toHaveClass("motion-reduce:animate-none");
  });
});
