import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { __setEmblaSlideCount } from "@/test/mockEmblaCarousel";
import type { CharacterAppearance } from "@/types/wiki";
import { IslandCharactersView } from "./IslandCharactersView";

// See mockEmblaCarousel.ts: jsdom can't run Embla's real layout math, this fake tracks a
// plain index instead.
vi.mock("embla-carousel-react", () => import("@/test/mockEmblaCarousel"));

const t = getDictionary("en");

describe("IslandCharactersView", () => {
  it("shows the empty-state copy when nobody is on the island yet", () => {
    render(
      <IslandCharactersView
        characters={[]}
        search=""
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    expect(screen.getByText(t.island.noCharacters)).toBeInTheDocument();
  });

  it("links each character card to its version page, carrying the active arc", () => {
    const characters: CharacterAppearance[] = [
      {
        characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
        epithet: "Pirate Hunter", bounty: 60_000_000, status: "Alive", faction: "Straw Hat Pirates",
        imageUrl: "/zoro.png", imageCredit: null,
      },
    ];

    __setEmblaSlideCount(characters.length);
    render(
      <IslandCharactersView
        characters={characters}
        search=""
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
        epithet: "", bounty: null, status: "Alive", faction: "Straw Hat Pirates", imageUrl: "", imageCredit: null,
      },
    ];

    __setEmblaSlideCount(characters.length);
    render(
      <IslandCharactersView
        characters={characters}
        search=""
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    const link = screen.getByRole("link", { name: /Roronoa Zoro/ });
    expect(link).toHaveAttribute("href", "/en/islands/shells-town/characters/roronoa-zoro");
  });

  it("filters the carousel down to matching characters as the search prop changes", () => {
    const characters: CharacterAppearance[] = [
      {
        characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
        epithet: "Pirate Hunter", bounty: 60_000_000, status: "Alive", faction: "Straw Hat Pirates",
        imageUrl: "", imageCredit: null,
      },
      {
        characterId: 2, slug: "nami", name: "Nami", alias: "Nami",
        epithet: "Cat Burglar", bounty: 16_000_000, status: "Alive", faction: "Straw Hat Pirates",
        imageUrl: "", imageCredit: null,
      },
    ];

    __setEmblaSlideCount(characters.length);
    const { rerender } = render(
      <IslandCharactersView
        characters={characters}
        search=""
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    expect(screen.getByRole("link", { name: /Roronoa Zoro/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Nami/ })).toBeInTheDocument();

    __setEmblaSlideCount(1);
    // The search field itself lives in IslandCharactersModal now (next to the title) — this
    // component just reacts to whatever `search` it's handed, so a prop change stands in for
    // the user typing.
    rerender(
      <IslandCharactersView
        characters={characters}
        search="cat burglar"
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    expect(screen.queryByRole("link", { name: /Roronoa Zoro/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Nami/ })).toBeInTheDocument();
  });

  it("shows the no-results copy when nothing matches the search", () => {
    const characters: CharacterAppearance[] = [
      {
        characterId: 1, slug: "roronoa-zoro", name: "Roronoa Zoro", alias: "Zoro",
        epithet: "Pirate Hunter", bounty: null, status: "Alive", faction: "Straw Hat Pirates",
        imageUrl: "", imageCredit: null,
      },
    ];

    __setEmblaSlideCount(characters.length);
    render(
      <IslandCharactersView
        characters={characters}
        search="nobody like this"
        t={t}
        islandSlug="shells-town"
        locale="en"
        activeArcOrder={null}
      />,
    );

    expect(screen.getByText(t.carousel.noResults)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Roronoa Zoro/ })).not.toBeInTheDocument();
  });
});
