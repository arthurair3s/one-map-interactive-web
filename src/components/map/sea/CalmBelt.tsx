"use client";

import { useMemo } from "react";
import { SeaKings } from "./SeaKings";
import { StillWater, type SeaArea } from "./StillWater";

/** Places for a Sea King to come up at, per million square units. */
const DENSITY = 11;

/** Chance of each place having one, every half a minute or so. The belts are meant to be empty: about
 *  one sighting a minute in the two of them together, and most of the time nothing. */
const ODDS = 0.025;

/** How far the Sea Kings keep from where the still water starts to fade into the waves. */
const SHY = 45;

/** The Calm Belt: water where nothing stirs and, once in a while, a Sea King under it. There's one on each side of
 *  the Grand Line, so it takes any area; give each its own `seed`. */
export function CalmBelt({ area, seed }: { area: SeaArea; seed?: number }) {
  const count = Math.min(16, Math.max(3, Math.round(((area.east - area.west) * (area.south - area.north) * DENSITY) / 1e6)));

  const deep = useMemo(
    () => ({ west: area.west + SHY, east: area.east - SHY, north: area.north + SHY, south: area.south - SHY }),
    [area],
  );

  return (
    <>
      <StillWater area={area} />
      <SeaKings area={deep} count={count} odds={ODDS} seed={seed} />
    </>
  );
}
