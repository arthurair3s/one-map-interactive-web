"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { SEA_HOLES_GLSL } from "./seaHoles";
import { useSeaMaterial } from "./useSeaMaterial";

export interface SeaColors {
  water: string;
  /** The lit side of the waves. */
  swell: string;
}

/** The four Blues. Another sea is another set of colors, not another component. */
export const BLUE_SEA: SeaColors = { water: "#0060ab", swell: "#0f86d0" };

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWater;
  uniform vec3 uSwell;
  varying vec2 vWorld;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}
  ${SEA_HOLES_GLSL}

  /** Long rollers going downwind: broad soft bands, bent and broken so they never line up. */
  float rollers(vec2 p, float size) {
    vec2 q = p / size;
    float bend = noise(q * 0.23 + uTime * 0.02) * 5.0 + noise(q * 0.71 - uTime * 0.03) * 1.6;
    float wave = 0.5 + 0.5 * sin(dot(q, vec2(0.5, 1.35)) + bend - uTime * 0.75);
    return wave * wave * wave * smoothstep(0.25, 0.75, noise(q * 0.31 + vec2(17.0, uTime * 0.04)));
  }

  void main() {
    if (overHole(vWorld)) discard;

    // Everything keeps about the same size on screen at every zoom: two sizes at once, one fading
    // into the other as the camera moves.
    float zoom = log2(max(cameraPosition.y, 1.0) / 260.0);
    float level = floor(zoom);
    float size = exp2(level);
    float next = smoothstep(0.15, 0.85, zoom - level);

    // One of them alone for a third of the zooms, and then the other isn't worked out.
    float roll = next < 1.0 ? rollers(vWorld, 13.0 * size) : 0.0;
    if (next > 0.0) roll = mix(roll, rollers(vWorld, 26.0 * size), next);

    float drift = 0.5 + 0.5 * sin(vWorld.x * 0.0021 + sin(vWorld.y * 0.0034 + uTime * 0.03) * 1.7 + uTime * 0.04);
    vec3 color = mix(uWater, uSwell, 0.22 * drift + 0.6 * roll);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Open sea with a bit of wind: soft bands of light rolling by, and nothing drawn on top of the
 *  water. It sits just below y=0, so the base of an island can overlap it without z-fighting. */
export function LivingSea({ colors = BLUE_SEA, size = 48000 }: { colors?: SeaColors; size?: number }) {
  const values = useMemo(
    () => ({
      uWater: new THREE.Color(colors.water),
      uSwell: new THREE.Color(colors.swell),
    }),
    [colors],
  );
  const material = useSeaMaterial({ fragment, values, haze: true, solid: true });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} material={material}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}
