import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import type { CharacterAppearance } from "@/types/wiki";
import { IslandCharactersView } from "./IslandCharactersView";

const t = getDictionary("en");

describe("IslandCharactersView", () => {
  it("shows the empty-state copy when nobody is on the island yet", () => {
    render(
      <IslandCharactersView characters={[]} t={t} islandSlug="shells-town" locale="en" activeArcOrder={null} />,
    );

    expect(screen.getByText(t.island.noCharacters)).toBeInTheDocument();
  });

  it("links each character card to its version page, carrying the active arc", () => {
    const characters: CharacterAppearance[] = [
      {
        characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
        epithet: "Pirate Hunter", bounty: 60_000_000, status: "Alive", faction: "Straw Hat Pirates",
        imageUrl: "/zoro.png",
      },
    ];

    render(
      <IslandCharactersView
        characters={characters}
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={3}
      />,
    );

    const link = screen.getByRole("link", { name: /Roronoa Zoro/ });
    expect(link).toHaveAttribute("href", "/en/islands/shells-town/characters/roronoa-zoro?arc=3");
    expect(screen.getByText("“Pirate Hunter”")).toBeInTheDocument();
    expect(screen.getByText("Alive")).toBeInTheDocument();
  });

  it("omits ?arc= from the character link when there's no active arc yet", () => {
    const characters: CharacterAppearance[] = [
      {
        characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
        epithet: "", bounty: null, status: "Alive", faction: "Straw Hat Pirates", imageUrl: "",
      },
    ];

    render(
      <IslandCharactersView
        characters={characters}
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    const link = screen.getByRole("link", { name: /Roronoa Zoro/ });
    expect(link).toHaveAttribute("href", "/en/islands/shells-town/characters/roronoa-zoro");
  });
});
