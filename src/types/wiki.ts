// Mirrors the DTOs in OnePieceMap.Application.Features.Wiki (backend-planning.md §5.3).

export interface Coordinates {
  x: number;
  y: number;
  z: number;
}

export interface WikiMapItem {
  id: number;
  /** Language-neutral, derived from the English name — the island's public URL segment. */
  slug: string;
  name: string;
  thumbnailUrl: string;
  modelUrl: string;
  coordinates: Coordinates;
  rotationY: number;
  scale: number;
  /** Smallest Arc.GlobalOrder this island ever appears in — drives the timeline filter (RN11). */
  firstAppearanceGlobalOrder: number;
  /** False for a place the journey never sails to: known from the start (0 above), quieter on the map. */
  onRoute: boolean;
}

export interface EventSummary {
  id: number;
  title: string;
  description: string;
  type: string;
  /** Position within its own visit — not a global sequence. */
  order: number;
  arcId: number;
  arcName: string;
  /** The list arrives sorted by this; it's what separates one visit from another (RN09). */
  arcGlobalOrder: number;
}

// Mirrors OnePieceMap.Domain.Enums.CharacterStatus — a closed set, serialized as its C#
// name. Not translated by the backend (backend-planning.md §9.1); StatusBadge maps it to
// a label via the `status` dictionary namespace.
export type CharacterStatus = "Alive" | "Deceased" | "Unknown" | "Imprisoned";

/** Who holds the rights to an image and where it came from (RN13). */
export interface ImageCredit {
  holder: string;
  sourceUrl: string | null;
  license: string | null;
}

export interface CharacterAppearance {
  characterId: number;
  slug: string;
  name: string;
  alias: string;
  epithet: string;
  bounty: number | null;
  status: CharacterStatus;
  faction: string;
  /** "" when there is no image. */
  imageUrl: string;
  imageCredit: ImageCredit | null;
}

/** Every CharacterVersion reached so far (RN09-style accumulation, not RN05's single
 *  resolved version) — one entry per arc where the character had a distinct version. */
export interface CharacterVersionDetails {
  id: number;
  alias: string;
  epithet: string;
  bounty: number | null;
  status: CharacterStatus;
  faction: string;
  /** "" when there is no image. */
  imageUrl: string;
  imageCredit: ImageCredit | null;
  description: string;
  arcId: number;
  arcName: string;
  arcGlobalOrder: number;
}

export interface CharacterDetails {
  id: number;
  name: string;
  slug: string;
  versions: CharacterVersionDetails[];
}

export interface IslandDetails {
  id: number;
  name: string;
  description: string;
  events: EventSummary[];
  characters: CharacterAppearance[];
  /** See WikiMapItem. */
  onRoute: boolean;
}

export interface WikiArc {
  id: number;
  name: string;
  slug: string;
  /** Saga-local numbering, for display only. Never use it for chronology (backend-planning.md §8). */
  order: number;
  /** Absolute position in the story — the value compared against firstAppearanceGlobalOrder. */
  globalOrder: number;
  sagaId: number;
  sagaName: string;
  sagaSlug: string;
  sagaOrder: number;
}
