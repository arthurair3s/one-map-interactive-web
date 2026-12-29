import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CollapsibleSearchField } from "./CollapsibleSearchField";

function Controlled({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <CollapsibleSearchField
      value={value}
      onChange={setValue}
      placeholder="Search characters…"
      ariaLabel="Search characters…"
    />
  );
}

describe("CollapsibleSearchField", () => {
  it("starts collapsed — no input in the document, just the icon button", () => {
    render(<Controlled />);

    expect(screen.queryByPlaceholderText("Search characters…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search characters…" })).toBeInTheDocument();
  });

  it("clicking the icon reveals the input, focused", async () => {
    const user = userEvent.setup();
    render(<Controlled />);

    await user.click(screen.getByRole("button", { name: "Search characters…" }));

    const input = screen.getByPlaceholderText("Search characters…");
    expect(input).toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it("typing calls onChange, and Escape collapses and clears", async () => {
    const user = userEvent.setup();
    render(<Controlled />);

    await user.click(screen.getByRole("button", { name: "Search characters…" }));
    await user.type(screen.getByPlaceholderText("Search characters…"), "zoro");
    expect(screen.getByPlaceholderText("Search characters…")).toHaveValue("zoro");

    await user.keyboard("{Escape}");

    expect(screen.queryByPlaceholderText("Search characters…")).not.toBeInTheDocument();
    // Cleared, not just collapsed — reopen and check the value reset.
    await user.click(screen.getByRole("button", { name: "Search characters…" }));
    expect(screen.getByPlaceholderText("Search characters…")).toHaveValue("");
  });

  // Every modal closes on Escape, listening on the window since before the search was opened.
  it("Escape in an open search is only for the search, the next one is for whatever is around it", async () => {
    const user = userEvent.setup();
    const closeModal = vi.fn();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeModal();
    window.addEventListener("keydown", onKey);
    render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Search characters…" }));

    await user.keyboard("{Escape}");
    expect(screen.queryByPlaceholderText("Search characters…")).not.toBeInTheDocument();
    expect(closeModal).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(closeModal).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", onKey);
  });

  it("opens again with the old text selected, so typing starts over", async () => {
    const user = userEvent.setup();
    render(<Controlled initial="nami" />);

    await user.click(screen.getByRole("button", { name: "Search characters…" }));
    await user.keyboard("zoro");

    expect(screen.getByPlaceholderText("Search characters…")).toHaveValue("zoro");
  });

  it("clicking outside collapses but keeps the search text applied", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Controlled />
        <button type="button">elsewhere</button>
      </div>,
    );

    await user.click(screen.getByRole("button", { name: "Search characters…" }));
    await user.type(screen.getByPlaceholderText("Search characters…"), "nami");

    await user.click(screen.getByRole("button", { name: "elsewhere" }));

    expect(screen.queryByPlaceholderText("Search characters…")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Search characters…" }));
    expect(screen.getByPlaceholderText("Search characters…")).toHaveValue("nami");
  });
});
