import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";

// Node's own experimental global `localStorage` (not jsdom's) is what this environment
// resolves to — it throws on getItem/setItem without a `--localstorage-file` flag this
// project doesn't set. sessionStorage isn't affected (jsdom's own implementation still
// wins for that one) — only localStorage needs the swap. ThemeToggle is the first thing
// that touches it.
const localStorageStore = new Map<string, string>();
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => localStorageStore.get(key) ?? null,
    setItem: (key: string, value: string) => void localStorageStore.set(key, value),
    removeItem: (key: string) => void localStorageStore.delete(key),
    clear: () => localStorageStore.clear(),
  },
});

// jsdom doesn't implement matchMedia — ThemeToggle falls back to it when no theme is
// stored yet.
window.matchMedia ??= ((query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia;

// Not using Vitest's `globals: true`, so Testing Library's auto-cleanup (which only
// wires itself up when it detects a global afterEach) never registers on its own —
// without this, each test's rendered DOM leaks into the next, so a later test can
// match the same element from an earlier render and "found multiple elements" fails.
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorageStore.clear();
});
