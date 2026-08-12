import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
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
