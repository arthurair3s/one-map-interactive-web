"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { CLOUD_LIGHT, CLOUD_SHADE, CLOUD_SHADOW, PUFFS_GLSL } from "./puffs";
import type { SeaArea } from "./StillWater";
import { useSeaMaterial } from "./useSeaMaterial";

/** A place where the clouds stay further back, so something on the edge can be seen whole. */
export interface CloudBay {
  x: number;
  z: number;
  radius: number;
  /** How much further out the clouds start there, in world units. */
  push: number;
}

/** "Never", for a side left open. */
const OPEN = 1e6;
const SIZE = 48000;

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec4 uClear;
  uniform vec4 uBay;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform vec3 uVeil;
  uniform vec3 uShadow;
  varying vec2 vWorld;
  ${PUFFS_GLSL}

  /** How far past the clear area a point is; negative inside it. */
  float beyond(vec2 p) {
    vec2 past = max(uClear.xy - p, p - uClear.zw);
    vec2 bay = (p - uBay.xy) / uBay.z;
    return max(past.x, past.y) - uBay.w * exp(-dot(bay, bay));
  }

  float cover(vec2 home) {
    // Loose at the edge, closing up further out. Clusters, not an even carpet.
    float out_ = beyond(home);
    float crowd = noise(home * 0.0021 + 5.0) + 0.24 * smoothstep(200.0, 1200.0, out_);
    return smoothstep(-20.0, 230.0, out_) * smoothstep(0.33, 0.68, crowd);
  }

  void main() {
    float out_ = beyond(vWorld);
    if (out_ < -260.0) discard;

    float ragged = (fbm(vWorld * 0.012 + uTime * 0.012) - 0.47) * 0.6;
    vec2 drift = vec2(uTime * 5.0, uTime * 1.6);
    vec2 heap = heapAt(vWorld, 330.0, ragged, drift);
    float body = heap.x;

    // Under a solid cloud there's nothing to see, so nothing to work out.
    if (body >= 1.0) {
      gl_FragColor = vec4(mix(uShade, uLight, heap.y), 1.0);
      #include <colorspace_fragment>
      return;
    }

    // What's left between the clouds: their shadow on the water, and a veil that thickens outwards.
    float shadow = smoothstep(0.0, 0.7, puffs(vWorld - vec2(46.0, 62.0), 330.0, 1.3, ragged, drift).x) * 0.24;
    float veil = 0.82 * smoothstep(60.0, 620.0, out_ + ragged * 160.0);
    vec3 between = mix(uShadow, uVeil, veil / max(veil + shadow * (1.0 - veil), 0.001));
    float under = veil + shadow * (1.0 - veil);

    float alpha = body + under * (1.0 - body);
    if (alpha < 0.004) discard;
    vec3 color = mix(between, mix(uShade, uLight, heap.y), body / alpha);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const COLORS = {
  uLight: new THREE.Color(CLOUD_LIGHT),
  uShade: new THREE.Color(CLOUD_SHADE),
  uVeil: new THREE.Color("#5f9ccb"),
  uShadow: new THREE.Color(CLOUD_SHADOW),
};

/**
 * Clouds over the seas that aren't on the map yet. Loose ones at the edge, closing up further out,
 * with a veil in the gaps: what's behind can't be made out, but it never looks like a wall. Say
 * which sides are closed and where the clouds start on each; the others stay open. Drawn over the
 * models and under the names, so it swallows a continent that runs off the map as well as the sea.
 */
export function CloudCover({ clear, bay }: { clear: Partial<SeaArea>; bay?: CloudBay }) {
  const { west = -OPEN, east = OPEN, north = -OPEN, south = OPEN } = clear;
  const { x = 0, z = 0, radius = 1, push = 0 } = bay ?? {};
  const values = useMemo(
    () => ({
      ...COLORS,
      uClear: new THREE.Vector4(west, north, east, south),
      uBay: new THREE.Vector4(x, z, radius, push),
    }),
    [west, east, north, south, x, z, radius, push],
  );
  const material = useSeaMaterial({ fragment, values, overEverything: true });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={material} renderOrder={490}>
      <planeGeometry args={[SIZE, SIZE]} />
    </mesh>
  );
}
