import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";

// LocaleSwitch (rendered inside the popover) reads these directly.
vi.mock("next/navigation", () => ({
  usePathname: () => "/en",
  useSearchParams: () => new URLSearchParams(),
}));

const { SettingsButton } = await import("./SettingsButton");

function renderSettingsButton(children?: React.ReactNode) {
  return render(
    <I18nProvider locale="en" t={getDictionary("en")}>
      <SettingsButton />
      {children}
    </I18nProvider>,
  );
}

describe("SettingsButton", () => {
  it("starts closed — no language/theme controls in the document", () => {
    renderSettingsButton();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clicking the gear opens the popover with language and theme controls", async () => {
    const user = userEvent.setup();
    renderSettingsButton();

    await user.click(screen.getByRole("button", { name: "Settings" }));

    const popover = screen.getByRole("dialog", { name: "Settings" });
    expect(popover).toBeInTheDocument();
    expect(screen.getByText("EN")).toBeInTheDocument();
    expect(screen.getByText("PT")).toBeInTheDocument();
  });

  it("Escape closes the popover", async () => {
    const user = userEvent.setup();
    renderSettingsButton();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clicking outside closes the popover", async () => {
    const user = userEvent.setup();
    renderSettingsButton(<button type="button">elsewhere</button>);

    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "elsewhere" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clicking the gear again toggles the popover closed", async () => {
    const user = userEvent.setup();
    renderSettingsButton();

    const gear = screen.getByRole("button", { name: "Settings" });
    await user.click(gear);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(gear);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
