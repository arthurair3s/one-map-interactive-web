import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import type { CharacterDetails } from "@/types/wiki";
import { CharacterDetailsView } from "./CharacterDetailsView";

const t = getDictionary("en");

const character: CharacterDetails = {
  id: 1,
  name: "Nico Robin",
  slug: "nico-robin",
  versions: [
    {
      id: 1, alias: "Miss All Sunday", epithet: "Devil Child", bounty: 79_000_000, status: "Alive",
      faction: "Baroque Works", imageUrl: "/robin-1.png", description: "Working for Crocodile.",
      arcId: 1, arcName: "Alabasta", arcGlobalOrder: 3,
    },
    {
      id: 2, alias: "Nico Robin", epithet: "Devil Child", bounty: 80_000_000, status: "Alive",
      faction: "Straw Hat Pirates", imageUrl: "/robin-2.png", description: "A Straw Hat now.",
      arcId: 2, arcName: "Loguetown", arcGlobalOrder: 9,
    },
  ],
};

describe("CharacterDetailsView", () => {
  it("shows the empty-state copy when no version has been revealed yet", () => {
    render(<CharacterDetailsView character={{ ...character, versions: [] }} t={t} />);
    expect(screen.getByText(t.character.noVersions)).toBeInTheDocument();
  });

  it("focuses the most recent version by default, not the first one met", () => {
    render(<CharacterDetailsView character={character} t={t} />);
    expect(screen.getByText("A Straw Hat now.")).toBeInTheDocument();
  });

  it("moves focus to the previous version on chevron click, and back on next", async () => {
    const user = userEvent.setup();
    render(<CharacterDetailsView character={character} t={t} />);

    // Default focus is the last version — "next" has nowhere further to go.
    expect(screen.getByLabelText(t.character.nextVersion)).toBeDisabled();

    await user.click(screen.getByLabelText(t.character.previousVersion));

    expect(screen.getByText("Working for Crocodile.")).toBeInTheDocument();
    expect(screen.getByLabelText(t.character.previousVersion)).toBeDisabled();
    expect(screen.getByLabelText(t.character.nextVersion)).not.toBeDisabled();

    await user.click(screen.getByLabelText(t.character.nextVersion));

    expect(screen.getByText("A Straw Hat now.")).toBeInTheDocument();
  });
});
