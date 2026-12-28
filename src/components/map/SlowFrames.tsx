"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** Asks a canvas with `frameloop="demand"` for a few frames per second. The map under a modal stays alive
 *  that way, blurred and half hidden, without taking from the modal what a map in full view needs. */
export function SlowFrames({ perSecond = 30 }: { perSecond?: number }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const timer = setInterval(() => invalidate(), 1000 / perSecond);
    return () => clearInterval(timer);
  }, [invalidate, perSecond]);

  return null;
}
