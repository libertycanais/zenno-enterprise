import { test, expect } from "@playwright/test";

test.describe("root application render", () => {
  test("loads the engineering shell with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Zenno Enterprise" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /design-system foundation preview/i }),
    ).toHaveAttribute("href", "/design-preview");
    expect(errors, `console errors: ${errors.join("; ")}`).toHaveLength(0);
  });
});
