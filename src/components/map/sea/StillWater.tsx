"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { useSeaMaterial } from "./useSeaMaterial";

/** A stretch of sea, in world units: +x is east, +z is south. */
export interface SeaArea {
  west: number;
  east: number;
  north: number;
  south: number;
}

/** Width of the edge where one sea turns into the other. */
const EDGE = 70;

const fragment = /* glsl */ `
  uniform vec4 uArea;
  uniform vec3 uStill;
  varying vec2 vWorld;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  void main() {
    // Distance to the nearest side of the area, positive inside.
    vec2 low = vWorld - uArea.xy;
    vec2 high = uArea.zw - vWorld;
    float into = min(min(low.x, low.y), min(high.x, high.y));
    into += (noise(vWorld.xy * vec2(0.006, 0.006) + 3.0) - 0.5) * 26.0;
    float alpha = smoothstep(0.0, ${EDGE.toFixed(1)}, into);
    if (alpha < 0.004) discard;

    // One flat color and no clock, on purpose: a sheen or a streak would already look like movement.
    gl_FragColor = vec4(uStill, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const STILL = new THREE.Color("#3f9fae");

/** Dead calm: it covers the living sea with water where nothing moves, not even a wave. */
export function StillWater({ area }: { area: SeaArea }) {
  const { west, east, north, south } = area;
  const values = useMemo(() => ({ uStill: STILL, uArea: new THREE.Vector4(west, north, east, south) }), [west, east, north, south]);
  const material = useSeaMaterial({ fragment, values, haze: true });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(west + east) / 2, -0.7, (north + south) / 2]} material={material} renderOrder={1}>
      <planeGeometry args={[east - west + 40, south - north + 40]} />
    </mesh>
  );
}
