"use client";

import { useFrame } from "@react-three/fiber";
import { useState } from "react";

/** One clock for every piece of the sea, shared by reference as a shader uniform: waves, still
 *  water, clouds and Sea Kings all read this same object. */
export const seaTime = { value: 0 };

/** Longest step it takes at once, in seconds: coming back to the tab shouldn't make the sea jump. */
const MAX_STEP = 0.1;

/** Moves the clock. One per canvas. For someone who asked the system for less motion the sea
 *  stays as it is, drawn but still. */
export function SeaClock() {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useFrame((_, delta) => {
    if (!still) seaTime.value += Math.min(delta, MAX_STEP);
  });

  return null;
}
