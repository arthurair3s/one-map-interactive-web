// Mirrors OnePieceMap.Application.Features.Wiki.WikiMapItemDto (backend-planning.md §5.3).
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
  firstAppearanceGlobalOrder: number;
}
