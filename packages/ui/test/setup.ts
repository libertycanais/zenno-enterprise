import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// @testing-library/react's auto-cleanup relies on a global `afterEach`, which
// Vitest does not inject unless `test.globals: true` is set. Register it
// explicitly so the DOM is unmounted between tests.
afterEach(() => {
  cleanup();
});
