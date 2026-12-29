import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MapSearch, type Place } from "./MapSearch";

const t = getDictionary("pt");
const went = vi.fn();
const opened = vi.fn();
const island = (name: string): Place => ({ id: name, name, goTo: () => went(name), open: () => opened(name) });
const PLACES = [island("Loguetown"), island("Cidade das Conchas (Shells Town)"), island("Baratie"), { id: "conomi", name: "Ilhas Conomi", goTo: () => went("Ilhas Conomi") }];

function Search() {
  const [query, setQuery] = useState("");
  return (
    <I18nProvider locale="pt" t={t}>
      <MapSearch places={PLACES} query={query} onQueryChange={setQuery} />
      <p data-testid="query">{query}</p>
      <button type="button">elsewhere</button>
    </I18nProvider>
  );
}

const field = () => screen.queryByRole("combobox");
const options = () => screen.queryAllByRole("option").map(({ textContent }) => textContent);
const current = () => screen.queryByRole("option", { selected: true })?.textContent;

describe("MapSearch", () => {
  let user: ReturnType<typeof userEvent.setup>;
  beforeEach(async () => {
    user = userEvent.setup();
    render(<Search />);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t.map.searchPlaceholder }));
  });
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens on every known place, with none picked: Enter alone goes nowhere", async () => {
    expect(options()).toEqual(["Baratie", "Cidade das Conchas(Shells Town)", "Ilhas Conomi", "Loguetown"]);
    expect(current()).toBeUndefined();

    await user.keyboard("{Enter}");
    expect(went).not.toHaveBeenCalled();
  });

  it("typing narrows it down, in either name, and says so when there's nothing", async () => {
    await user.keyboard("shells");
    expect(options()).toEqual(["Cidade das Conchas(Shells Town)"]);

    await user.keyboard("xyz");
    expect(options()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent(t.map.noPlaces);
  });

  it("Enter goes to the best answer, and Enter again opens it", async () => {
    await user.keyboard("logue{Enter}");
    expect(went.mock.calls).toEqual([["Loguetown"]]);
    expect(opened).not.toHaveBeenCalled();
    // The names on the map are back, and what's left to do is on the list.
    expect(screen.getByTestId("query")).toBeEmptyDOMElement();
    expect(field()).toHaveValue("Loguetown");
    expect(options()).toEqual(["Abrir Loguetown"]);

    await user.keyboard("{Enter}");
    expect(opened.mock.calls).toEqual([["Loguetown"]]);
    expect(field()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.map.searchPlaceholder })).toHaveFocus();
  });

  it("a translated name is short in the field and in the offer to open it", async () => {
    await user.keyboard("shells{Enter}");
    expect(field()).toHaveValue("Cidade das Conchas");
    expect(options()).toEqual(["Abrir Cidade das Conchas"]);
  });

  it("the arrows go through the list, around both ends, and the field tells which one it is", async () => {
    await user.keyboard("{ArrowUp}");
    expect(current()).toBe("Loguetown");
    await user.keyboard("{ArrowDown}");
    expect(current()).toBe("Baratie");
    expect(field()).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { selected: true }).id);

    await user.keyboard("{Enter}");
    expect(went.mock.calls).toEqual([["Baratie"]]);
  });

  it("a click on a place goes there and gets the search out of the way", async () => {
    await user.keyboard("bara");
    await user.click(screen.getByRole("option", { name: "Baratie" }));

    expect(went.mock.calls).toEqual([["Baratie"]]);
    expect(opened).not.toHaveBeenCalled();
    expect(field()).not.toBeInTheDocument();
    expect(screen.getByTestId("query")).toBeEmptyDOMElement();
  });

  it("on a phone Enter does the same: its keyboard would stay over the map", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: coarse)" }));
    await user.keyboard("bara{Enter}");

    expect(went.mock.calls).toEqual([["Baratie"]]);
    expect(field()).not.toBeInTheDocument();
  });

  it("a land has no page, so there's nothing more to offer once there", async () => {
    await user.keyboard("conomi{Enter}");
    expect(went.mock.calls).toEqual([["Ilhas Conomi"]]);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(went).toHaveBeenCalledOnce();
  });

  it("typing again after getting somewhere starts a new search", async () => {
    await user.keyboard("logue{Enter}");
    await user.clear(field()!);
    await user.keyboard("bara");
    expect(options()).toEqual(["Baratie"]);
  });

  it("Escape clears it and leaves the focus on the icon; a click elsewhere keeps the focus there", async () => {
    await user.keyboard("bara{Escape}");
    expect(screen.getByTestId("query")).toBeEmptyDOMElement();
    expect(screen.getByRole("button", { name: t.map.searchPlaceholder })).toHaveFocus();

    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "elsewhere" }));
    expect(field()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "elsewhere" })).toHaveFocus();
  });
});
