import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { applyStoredTheme, THEME_SCRIPT } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const t = getDictionary("en");
const theme = () => document.documentElement.dataset.theme;
const renderToggle = () => render(<I18nProvider locale="en" t={t}><ThemeToggle /></I18nProvider>);

describe("theme", () => {
  beforeEach(() => delete document.documentElement.dataset.theme);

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

  // The page can't wait for the panel to be opened to look as it was left.
  it.each([
    ["the script in the page", () => new Function(THEME_SCRIPT)()],
    ["the app, when it mounts again", applyStoredTheme],
  ])("%s brings back what was chosen, and ignores anything else", (_, apply) => {
    localStorage.setItem("theme", "neon");
    apply();
    expect(theme()).toBeUndefined();

    localStorage.setItem("theme", "light");
    apply();
    expect(theme()).toBe("light");
  });
});
