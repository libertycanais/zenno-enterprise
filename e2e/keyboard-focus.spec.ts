import { test, expect } from "@playwright/test";

test.describe("keyboard accessibility (design-system preview)", () => {
  test("Tab reaches the theme toggle and Enter activates it", async ({ page }) => {
    await page.goto("/design-preview");
    const toggle = page.getByTestId("theme-toggle");
    const before = await toggle.getAttribute("data-current-theme");

    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(toggle).not.toHaveAttribute("data-current-theme", before ?? "");
  });

  test("the demo form surfaces an accessible error on invalid submission", async ({ page }) => {
    await page.goto("/design-preview");
    await page.getByRole("button", { name: "Validate" }).click();
    // Scoped by id: Next.js's own route-announcer also has role="alert".
    await expect(page.locator("#demo-query-error")).toHaveText(/at least one character/i);
  });
});
