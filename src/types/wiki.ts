// Mirrors the DTOs in OnePieceMap.Application.Features.Wiki (backend-planning.md §5.3).

export interface Coordinates {
  x: number;
  y: number;
  z: number;
}

export interface WikiMapItem {
  id: number;
  name: string;
  thumbnailUrl: string;
  modelUrl: string;
  coordinates: Coordinates;
  rotationY: number;
  scale: number;
  /** Smallest Arc.GlobalOrder this island ever appears in — drives the timeline filter (RN11). */
  firstAppearanceGlobalOrder: number;
}

export interface WikiSaga {
  id: number;
  name: string;
  order: number;
}

export interface WikiArc {
  id: number;
  name: string;
  /** Saga-local numbering, for display only. Never use it for chronology (backend-planning.md §8). */
  order: number;
  /** Absolute position in the story — the value compared against firstAppearanceGlobalOrder. */
  globalOrder: number;
}
