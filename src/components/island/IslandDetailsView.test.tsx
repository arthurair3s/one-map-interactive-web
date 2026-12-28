import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import type { IslandDetails } from "@/types/wiki";
import { IslandDetailsView } from "./IslandDetailsView";

// IslandModelPreview mounts a real WebGL canvas (@react-three/fiber) — nothing jsdom can
// render, and not what this file is testing. See IslandNode/MapCanvas: none of the R3F
// scene is unit-tested for the same reason, only verified manually/via Playwright.
vi.mock("@/components/island/IslandModelPreview", () => ({
  IslandModelPreview: () => null,
}));

const t = getDictionary("en");

const baseIsland: IslandDetails = {
  id: 1,
  name: "Shells Town",
  description: "A Marine base town.",
  events: [],
  characters: [],
  onRoute: true,
};

describe("IslandDetailsView", () => {
  it("shows the empty-state copy when nothing has happened here yet", () => {
    render(
      <IslandDetailsView
        island={baseIsland}
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    expect(screen.getByText(t.island.noEvents)).toBeInTheDocument();
    expect(screen.getByText(t.island.noCharacters)).toBeInTheDocument();
  });

  it("has nothing to apologize for at a place the journey never sails to", () => {
    render(
      <IslandDetailsView island={{ ...baseIsland, name: "Yotsuba Island", onRoute: false }} t={t} islandSlug="yotsuba" locale="en" activeArcOrder={1} />,
    );

    expect(screen.getByText(baseIsland.description)).toBeInTheDocument();
    expect(screen.queryByText(t.island.noEvents)).not.toBeInTheDocument();
    expect(screen.queryByText(t.island.noCharacters)).not.toBeInTheDocument();
  });

  it("says that what it knows about such a place is hearsay, not events", () => {
    const told = { id: 1, title: "Two Girls on the Battlefield", description: "...", type: "Lore", order: 1, arcId: 5, arcName: "Arlong Park", arcGlobalOrder: 5 };
    render(
      <IslandDetailsView island={{ ...baseIsland, onRoute: false, events: [told] }} t={t} islandSlug="oykot" locale="en" activeArcOrder={5} />,
    );

    expect(screen.getByText(t.island.told)).toBeInTheDocument();
    expect(screen.queryByText(t.island.events)).not.toBeInTheDocument();
    expect(screen.getByText("Two Girls on the Battlefield")).toBeInTheDocument();
  });

  it("groups events under their own visit (arc), in the order the API sent them", () => {
    const island: IslandDetails = {
      ...baseIsland,
      events: [
        { id: 1, title: "First visit event", description: "...", type: "Lore", order: 1, arcId: 1, arcName: "Romance Dawn", arcGlobalOrder: 1 },
        { id: 2, title: "Later visit event", description: "...", type: "Combat", order: 1, arcId: 2, arcName: "Loguetown", arcGlobalOrder: 9 },
      ],
    };

    render(
      <IslandDetailsView island={island} t={t} islandSlug="shells-town" locale="en" activeArcOrder={9} />,
    );

    expect(screen.getByText("Romance Dawn")).toBeInTheDocument();
    expect(screen.getByText("Loguetown")).toBeInTheDocument();
    expect(screen.getByText("First visit event")).toBeInTheDocument();
    expect(screen.getByText("Later visit event")).toBeInTheDocument();
  });

  it("links to the characters screen (not an inline list), carrying the active arc and a count", () => {
    const island: IslandDetails = {
      ...baseIsland,
      characters: [
        {
          characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
          epithet: "Pirate Hunter", bounty: 60_000_000, status: "Alive", faction: "Straw Hat Pirates",
          imageUrl: "/zoro.png", imageCredit: null,
        },
      ],
    };

    render(
      <IslandDetailsView island={island} t={t} islandSlug="shells-town" locale="en" activeArcOrder={3} />,
    );

    const link = screen.getByRole("link", { name: new RegExp(t.island.characters) });
    expect(link).toHaveAttribute("href", "/en/islands/shells-town/characters?arc=3");
    expect(link).toHaveTextContent("1");
    // The character itself isn't rendered inline anymore — it lives on its own screen.
    expect(screen.queryByText("Roronoa Zoro")).not.toBeInTheDocument();
  });

  it("omits ?arc= from the characters link when there's no active arc yet", () => {
    const island: IslandDetails = {
      ...baseIsland,
      characters: [
        {
          characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
          epithet: "", bounty: null, status: "Alive", faction: "Straw Hat Pirates", imageUrl: "", imageCredit: null,
        },
      ],
    };

    render(
      <IslandDetailsView island={island} t={t} islandSlug="shells-town" locale="en" activeArcOrder={null} />,
    );

    const link = screen.getByRole("link", { name: new RegExp(t.island.characters) });
    expect(link).toHaveAttribute("href", "/en/islands/shells-town/characters");
  });
});
