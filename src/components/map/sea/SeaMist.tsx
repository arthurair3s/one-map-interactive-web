"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MIST_LUMPS } from "./drawMist";
import { mistTexture } from "./mistTexture";
import { createSeaMaterial } from "./useSeaMaterial";

const fragment = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uBanks;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform float uDense;
  uniform float uOwn;
  uniform float uSpan;
  varying vec2 vWorld;
  varying vec2 vUv;
  #include <fog_pars_fragment>

  void main() {
    float out_ = length(vUv - 0.5) * 2.0;
    if (out_ > 1.0) discard;
    // Slow enough to be noticed only by who stays looking.
    float drift = uTime * 0.0045;
    vec2 p = vWorld / uSpan + uOwn * vec2(0.37, 0.61);
    vec2 bend = texture2D(uBanks, p * 0.8 + vec2(-drift * 0.6, drift * 0.5)).gr - 0.47;
    float bank = texture2D(uBanks, p + bend * 0.26 + vec2(drift, drift * 0.35)).r;
    // The edge is as torn as the inside: fog has no outline.
    float torn = out_ + bend.x * 0.8;
    float alpha = smoothstep(0.27, 0.68, bank) * (1.0 - smoothstep(0.56, 1.04, torn)) * (1.0 - smoothstep(0.84, 1.0, out_)) * uDense;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uShade, uLight, smoothstep(0.34, 0.72, bank)), alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export interface Mist {
  /** Center and size on the map, in world units. */
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Sheets one above the other. What stands in the fog sinks into it little by little, instead of being cut at one height. */
  layers: readonly { y: number; dense: number }[];
  /** How big a bank is, in world units. */
  bank: number;
  light: string;
  shade: string;
}

/** Low fog over a stretch of sea, with whatever is there standing in it. Banks that open and close as they drift. */
export function SeaMist({ x, z, width, depth, layers, bank, light, shade }: Mist) {
  const materials = useMemo(
    () =>
      layers.map(({ dense }, own) =>
        createSeaMaterial({
          fragment,
          haze: true,
          values: { uBanks: mistTexture(), uLight: new THREE.Color(light), uShade: new THREE.Color(shade), uDense: dense, uOwn: own, uSpan: bank * MIST_LUMPS },
        }),
      ),
    [layers, bank, light, shade],
  );
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  return layers.map(({ y }, index) => (
    <mesh key={y} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[width, depth, 1]} material={materials[index]} renderOrder={5 + index} raycast={() => null}>
      <circleGeometry args={[0.5, 24]} />
    </mesh>
  ));
}
