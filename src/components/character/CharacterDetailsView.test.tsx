import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { __setEmblaSlideCount } from "@/test/mockEmblaCarousel";
import type { CharacterDetails } from "@/types/wiki";
import { CharacterDetailsView } from "./CharacterDetailsView";

// See mockEmblaCarousel.ts: jsdom can't run Embla's real layout math, this fake tracks a
// plain index instead.
vi.mock("embla-carousel-react", () => import("@/test/mockEmblaCarousel"));

const t = getDictionary("en");

const character: CharacterDetails = {
  id: 1,
  name: "Nico Robin",
  slug: "nico-robin",
  versions: [
    {
      id: 1, alias: "Miss All Sunday", epithet: "Devil Child", bounty: 79_000_000, status: "Alive",
      faction: "Baroque Works", imageUrl: "/robin-1.png", imageCredit: null, description: "Working for Crocodile.",
      arcId: 1, arcName: "Alabasta", arcGlobalOrder: 3,
    },
    {
      id: 2, alias: "Nico Robin", epithet: "Devil Child", bounty: 80_000_000, status: "Alive",
      faction: "Straw Hat Pirates", imageUrl: "/robin-2.png", imageCredit: null, description: "A Straw Hat now.",
      arcId: 2, arcName: "Loguetown", arcGlobalOrder: 9,
    },
  ],
};

describe("CharacterDetailsView", () => {
  beforeEach(() => __setEmblaSlideCount(character.versions.length));

  it("shows the empty-state copy when no version has been revealed yet", () => {
    render(<CharacterDetailsView locale="en" character={{ ...character, versions: [] }} search="" t={t} />);
    expect(screen.getByText(t.character.noVersions)).toBeInTheDocument();
  });

  it("focuses the most recent version by default, not the first one met", () => {
    render(<CharacterDetailsView locale="en" character={character} search="" t={t} />);
    expect(screen.getByText("A Straw Hat now.")).toBeInTheDocument();
  });

  it("moves focus to the previous version on chevron click, and back on next", async () => {
    const user = userEvent.setup();
    render(<CharacterDetailsView locale="en" character={character} search="" t={t} />);

    await user.click(screen.getByLabelText(t.carousel.previous));
    expect(screen.getByText("Working for Crocodile.")).toBeInTheDocument();

    await user.click(screen.getByLabelText(t.carousel.next));
    expect(screen.getByText("A Straw Hat now.")).toBeInTheDocument();
  });

  it("loops from the last version back to the first on next", async () => {
    const user = userEvent.setup();
    render(<CharacterDetailsView locale="en" character={character} search="" t={t} />);

    // Default focus is the last (most recent) version — one more "next" wraps to the first.
    await user.click(screen.getByLabelText(t.carousel.next));
    expect(screen.getByText("Working for Crocodile.")).toBeInTheDocument();
  });

  it("filters the carousel down to matching versions as the search prop changes", () => {
    const { rerender } = render(<CharacterDetailsView locale="en" character={character} search="" t={t} />);

    expect(screen.getByText("Miss All Sunday")).toBeInTheDocument();
    expect(screen.getByText("Nico Robin")).toBeInTheDocument();

    __setEmblaSlideCount(1);
    // The search field itself lives in CharacterModal now (next to the character's name) —
    // this component just reacts to whatever `search` it's handed, so a prop change stands
    // in for the user typing.
    rerender(<CharacterDetailsView locale="en" character={character} search="miss all sunday" t={t} />);

    expect(screen.getByText("Miss All Sunday")).toBeInTheDocument();
    expect(screen.queryByText("Nico Robin")).not.toBeInTheDocument();
  });

  it("shows the no-results copy when nothing matches the search", () => {
    render(<CharacterDetailsView locale="en" character={character} search="nobody like this" t={t} />);

    expect(screen.getByText(t.carousel.noResults)).toBeInTheDocument();
    expect(screen.queryByText("Miss All Sunday")).not.toBeInTheDocument();
  });
});
