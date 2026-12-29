import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { applyTheme, keepTheme, THEME_SCRIPT } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const t = getDictionary("en");
const theme = () => document.documentElement.dataset.theme;
const renderToggle = () => render(<I18nProvider locale="en" t={t}><ThemeToggle /></I18nProvider>);

/** What the system prefers. Returns how to change it later, as it does by itself at night. */
function system(preferred: string) {
  const listeners = new Set<() => void>();
  const query = { matches: preferred === "dark", addEventListener: (_: string, on: () => void) => listeners.add(on), removeEventListener: (_: string, on: () => void) => listeners.delete(on) };
  vi.stubGlobal("matchMedia", () => query);

  return (next: string) => {
    query.matches = next === "dark";
    listeners.forEach((on) => on());
  };
}

describe("theme", () => {
  beforeEach(() => delete document.documentElement.dataset.theme);
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("switching applies the theme and remembers it", async () => {
    const user = userEvent.setup();
    renderToggle();

    await user.click(screen.getByRole("button", { name: t.theme.toDark }));
    expect(theme()).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");

    await user.click(screen.getByRole("button", { name: t.theme.toLight }));
    expect(theme()).toBe("light");
  });

  // Opening the panel mounts the toggle: that alone used to freeze the system's theme as a choice.
  it("just showing the button chooses nothing", () => {
    renderToggle();

    expect(localStorage.getItem("theme")).toBeNull();
    expect(theme()).toBeUndefined();
  });

  describe.each([
    ["the script in the page", () => new Function(THEME_SCRIPT)()],
    ["the app, when it mounts again", applyTheme],
  ])("%s", (_, apply) => {
    // The page can't wait for the panel to be opened to look as it was left.
    it("brings back what was chosen, whatever the system says", () => {
      system("dark");
      localStorage.setItem("theme", "light");
      apply();
      expect(theme()).toBe("light");
    });

    it.each(["light", "dark"])("goes by the system when nothing was, or it makes no sense: %s", (preferred) => {
      system(preferred);
      apply();
      expect(theme()).toBe(preferred);

      localStorage.setItem("theme", "neon");
      apply();
      expect(theme()).toBe(preferred);
    });

    it("goes by the system when the browser keeps nothing", () => {
      system("dark");
      vi.spyOn(localStorage, "getItem").mockImplementation(() => { throw new Error("denied"); });
      apply();
      expect(theme()).toBe("dark");
    });
  });

  it("follows the system while it changes, until there's a choice", () => {
    const change = system("light");
    const stop = keepTheme();
    expect(theme()).toBe("light");

    change("dark");
    expect(theme()).toBe("dark");

    localStorage.setItem("theme", "dark");
    change("light");
    expect(theme()).toBe("dark");

    stop();
    localStorage.clear();
    change("light");
    expect(theme()).toBe("dark");
  });
});
