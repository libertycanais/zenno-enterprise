import { test, expect } from "@playwright/test";

/**
 * Real-browser theme behavior — the class must exist on <html> before Playwright
 * even starts asserting (no flash of unstyled/wrong theme), and switching must
 * persist across a reload (localStorage), which only a real browser proves.
 */
test.describe("theme switching (design-system preview)", () => {
  test("hydrates, switches theme, and persists across reload", async ({ page }) => {
    await page.goto("/design-preview");

    const toggle = page.getByTestId("theme-toggle");
    await expect(toggle).toBeVisible();

    // Cycle to a known state (light) regardless of the system default.
    await expect(page.locator("html")).toHaveAttribute("class", /light|dark/);
    let current = (await toggle.getAttribute("data-current-theme")) ?? "";
    while (current !== "light") {
      await toggle.click();
      current = (await toggle.getAttribute("data-current-theme")) ?? "";
    }
    await expect(page.locator("html")).not.toHaveClass("dark");

    await toggle.click(); // light -> dark
    await expect(page.locator("html")).toHaveClass("dark");
    await expect(toggle).toHaveAttribute("data-current-theme", "dark");

    await page.reload();
    await expect(page.locator("html")).toHaveClass("dark");
  });

  test("applies the semantic dark background token after switching", async ({ page }) => {
    await page.goto("/design-preview");
    const toggle = page.getByTestId("theme-toggle");
    let current = (await toggle.getAttribute("data-current-theme")) ?? "";
    while (current !== "dark") {
      await toggle.click();
      current = (await toggle.getAttribute("data-current-theme")) ?? "";
    }
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    // --background in .dark is "224 24% 8%" -> rgb(16, 18, 25).
    expect(bg).toBe("rgb(16, 18, 25)");
  });
});
