import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";

// Not using Vitest's `globals: true`, so Testing Library's auto-cleanup (which only
// wires itself up when it detects a global afterEach) never registers on its own —
// without this, each test's rendered DOM leaks into the next, so a later test can
// match the same element from an earlier render and "found multiple elements" fails.
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
