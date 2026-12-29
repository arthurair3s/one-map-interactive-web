"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import * as THREE from "three";
import type { CameraHeading } from "@/hooks/useMapCamera";
import { planFlight, type Flight } from "./flight";

/** How far behind the target the camera sits, as a fraction of its height.
 *  Fixed, which is what keeps every island lit and read from the same angle. */
export const TILT = 0.75;

/** Distance from the camera to the point it looks at, as a multiple of its height. */
export const CAMERA_DISTANCE = Math.hypot(1, TILT);

/** The tallest thing on the map, with some air: the camera flies over the Reverse Mountain. */
const TALLEST = 1300;

/**
 * What the camera can see, from its height. Roads and ground are layers a hair apart, and depth precision is
 * what keeps them from flickering into each other: from afar nothing is close, so nothing close is looked for.
 */
export function depthRange(height: number) {
  return { near: Math.max(20, (height - TALLEST) * 0.8), far: Math.max(9000, height * 2.6) };
}

export interface CameraTarget {
  x: number;
  z: number;
  height: number;
}

/**
 * Locked isometric rig: the camera pans and zooms but never orbits, so the map
 * always reads the same way and nobody can get lost pointing at empty sky.
 */
export function IsometricCamera({ headingRef, seenRef }: {
  /** Where to go: written by useMapCamera, read here. */
  headingRef: RefObject<CameraHeading>;
  /** Where the camera really is, frame by frame: written here, read by useMapCamera. */
  seenRef: RefObject<CameraTarget>;
}) {
  const heading = useRef<CameraTarget | null>(null);
  const flight = useRef<Flight | null>(null);
  const elapsed = useRef(0);

  useFrame(({ camera }, delta) => {
    const { target, flying } = headingRef.current;
    const first = heading.current === null;
    if (heading.current !== target) {
      heading.current = target;
      elapsed.current = 0;
      flight.current = flying && !first ? planFlight(seenRef.current, target) : null;
      if (flight.current && window.matchMedia("(prefers-reduced-motion: reduce)").matches) elapsed.current = Infinity;
    }

    const now = seenRef.current;
    if (flight.current) {
      // A slow frame shouldn't make it jump ahead. The limits of the stage hold for both ends of the
      // trip, not for what's in between: they'd push the camera sideways and back.
      elapsed.current += Math.min(delta, 0.1);
      seenRef.current = flight.current.at(elapsed.current / flight.current.duration);
    } else {
      // First frame snaps; afterwards it eases, so zooming glides instead of cutting.
      const alpha = first ? 1 : 0.12;
      seenRef.current = {
        x: THREE.MathUtils.lerp(now.x, target.x, alpha),
        z: THREE.MathUtils.lerp(now.z, target.z, alpha),
        height: THREE.MathUtils.lerp(now.height, target.height, alpha),
      };
    }

    const { x, z, height } = seenRef.current;
    camera.position.set(x, height, z + height * TILT);
    camera.lookAt(x, 0, z);

    const { near, far } = depthRange(height);
    if (camera instanceof THREE.PerspectiveCamera && (camera.near !== near || camera.far !== far)) {
      Object.assign(camera, { near, far });
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
