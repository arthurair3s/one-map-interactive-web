"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

/** How far behind the target the camera sits, as a fraction of its height.
 *  Fixed, which is what keeps every island lit and read from the same angle. */
const TILT = 0.75;

/** Distance from the camera to the point it looks at, as a multiple of its height. */
export const CAMERA_DISTANCE = Math.hypot(1, TILT);

export interface CameraTarget {
  x: number;
  z: number;
  height: number;
}

/**
 * Locked isometric rig: the camera pans and zooms but never orbits, so the map
 * always reads the same way and nobody can get lost pointing at empty sky.
 */
export function IsometricCamera({ target }: { target: CameraTarget }) {
  const { camera } = useThree();

  const currentLook = useRef(new THREE.Vector3(target.x, 0, target.z));
  const currentPos = useRef(
    new THREE.Vector3(target.x, target.height, target.z + target.height * TILT),
  );
  const settled = useRef(false);

  useFrame(() => {
    const destLook = new THREE.Vector3(target.x, 0, target.z);
    const destPos = new THREE.Vector3(
      target.x,
      target.height,
      target.z + target.height * TILT,
    );

    // First frame snaps; afterwards it eases, so programmatic moves (selecting an
    // island, scrubbing the timeline) glide instead of cutting.
    const alpha = settled.current ? 0.12 : 1;
    settled.current = true;

    currentLook.current.lerp(destLook, alpha);
    currentPos.current.lerp(destPos, alpha);

    camera.position.copy(currentPos.current);
    camera.lookAt(currentLook.current);
  });

  return null;
}
