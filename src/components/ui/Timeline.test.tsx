import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { TimelineSaga } from "@/lib/sagas";
import { Timeline } from "./Timeline";

const sagas: TimelineSaga[] = [
  { id: 1, name: "East Blue", slug: "east-blue", order: 1, startGlobalOrder: 1, endGlobalOrder: 6 },
  { id: 2, name: "Alabasta", slug: "alabasta", order: 2, startGlobalOrder: 7, endGlobalOrder: 11 },
  { id: 3, name: "Sky Island", slug: "sky-island", order: 3, startGlobalOrder: 12, endGlobalOrder: 13 },
];

function renderTimeline(activeArcOrder: number, list = sagas, onChange = vi.fn()) {
  const t = getDictionary("en");
  return {
    onChange,
    ...render(
      <I18nProvider locale="en" t={t}>
        <Timeline sagas={list} activeArcOrder={activeArcOrder} onChange={onChange} />
      </I18nProvider>,
    ),
  };
}

describe("Timeline", () => {
  it("renders nothing when there are no sagas", () => {
    const { container } = renderTimeline(1, []);
    expect(container).toBeEmptyDOMElement();
  });

  it("controls sagas on the desktop slider using each saga's endGlobalOrder", () => {
    const { onChange } = renderTimeline(3);
    const slider = screen.getByRole("slider", { name: "JOURNEY" });

    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "2");
    expect(slider).toHaveValue("0");
    expect(slider).toHaveAttribute("aria-valuetext", "East Blue");

    fireEvent.change(slider, { target: { value: "1" } });
    expect(onChange).toHaveBeenCalledWith(11);
  });

  it("steps through sagas on the mobile pill and disables edges", () => {
    const { onChange, rerender } = renderTimeline(6);
    const t = getDictionary("en");

    expect(screen.getByRole("button", { expanded: false })).toHaveTextContent("Saga · 1/3East Blue");
    expect(screen.getByRole("button", { name: "Previous saga" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next saga" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Next saga" }));
    expect(onChange).toHaveBeenCalledWith(11);

    rerender(
      <I18nProvider locale="en" t={t}>
        <Timeline sagas={sagas} activeArcOrder={13} onChange={onChange} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "Previous saga" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next saga" })).toBeDisabled();
  });

  it("opens the mobile saga picker, selects a saga, and closes on Escape or outside click", () => {
    const { onChange } = renderTimeline(6);
    const toggle = screen.getByRole("button", { expanded: false });

    fireEvent.click(toggle);
    const listbox = screen.getByRole("listbox", { name: "Sagas" });
    expect(listbox).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(3);

    fireEvent.click(screen.getByRole("option", { name: /Sky Island/ }));
    expect(onChange).toHaveBeenCalledWith(13);
    expect(screen.queryByRole("listbox", { name: "Sagas" })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByRole("listbox", { name: "Sagas" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("listbox", { name: "Sagas" })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByRole("listbox", { name: "Sagas" })).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("listbox", { name: "Sagas" })).not.toBeInTheDocument();
  });

  it("handles a single saga cleanly without NaN or enabled arrows", () => {
    renderTimeline(6, [sagas[0]]);

    const slider = screen.getByRole("slider", { name: "JOURNEY" });
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "0");
    expect(slider).toHaveValue("0");
    expect(screen.getByRole("button", { name: "Previous saga" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next saga" })).toBeDisabled();
  });
});
