import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// @testing-library/react's auto-cleanup relies on a global `afterEach`, which
// Vitest does not inject unless `test.globals: true` is set. Register it
// explicitly so the DOM is unmounted between tests.
afterEach(() => {
  cleanup();
  // next-themes persists the chosen theme to localStorage, which jsdom does
  // not reset between tests in the same file — clear it so each test starts
  // from the theme it explicitly requests (defaultTheme), not a leftover.
  window.localStorage.clear();
});

// jsdom does not implement matchMedia; next-themes reads it to resolve the
// "system" theme preference.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});
