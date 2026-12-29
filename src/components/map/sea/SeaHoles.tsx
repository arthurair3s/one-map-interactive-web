"use client";

import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { SEA_HOLES } from "./seaHoles";
import { createSeaMaterial } from "./useSeaMaterial";

const mist = /* glsl */ `
  uniform float uTime;
  uniform vec3 uMist;
  varying vec2 vWorld;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  void main() {
    float out_ = length(vUv - 0.5) * 2.0;
    vec2 p = vWorld * 0.013;
    float puff = fbm(p + vec2(uTime * 0.02, -uTime * 0.013) + 0.55 * noise(p * 1.7 - uTime * 0.02));
    // Thick against the walls, where the water lands. The middle stays dark: nobody knows where it goes.
    float thick = smoothstep(0.35, 0.95, out_) * 0.85 + 0.18;
    float alpha = clamp(smoothstep(0.26, 0.72, puff) * thick * 1.25, 0.0, 0.92) * (1.0 - smoothstep(0.86, 1.0, out_));
    gl_FragColor = vec4(uMist, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** How far past the edge of the hole the foam goes, in widths of the hole. */
const REACH = 1.16;

const lip = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFoam;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  void main() {
    // 1 is the edge. The sea speeds up as it gets there: patches of foam, pulled towards the fall.
    vec2 q = (vUv - 0.5) * ${(REACH * 2).toFixed(2)};
    float out_ = length(q);
    float turn = atan(q.y, q.x) * 9.0;
    float pulled = noise(vec2(turn, out_ * 12.0 + uTime * 0.35)) * 0.6 + noise(vec2(turn * 2.9, out_ * 26.0 + uTime * 0.6)) * 0.4;
    float near = 1.0 - smoothstep(0.99, ${(REACH - 0.01).toFixed(2)}, out_);
    float alpha = smoothstep(0.68 - near * 0.4, 1.1 - near * 0.36, pulled) * near * 0.7 * smoothstep(0.945, 0.965, out_);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uFoam, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Shared by every hole, and kept for the whole session. */
let shared: { mist: THREE.ShaderMaterial; lip: THREE.ShaderMaterial } | null = null;
const materials = () =>
  (shared ??= {
    mist: createSeaMaterial({ fragment: mist, values: { uMist: new THREE.Color("#b9dff2") }, haze: true }),
    lip: createSeaMaterial({ fragment: lip, values: { uFoam: new THREE.Color("#f0fafe") }, haze: true }),
  });

/** How far down the mist lies: over the bottom of the model's wall, which would show an end to it. */
const MIST_DEPTH = -72;
/** The wall narrows on the way down (hole(), in enies-lobby.blockout.py): the mist has to stay inside. */
const MIST_FIT = 0.89;
const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/**
 * What the site adds to a hole in the sea (seaHoles.ts): foam where the water starts to fall, and mist where
 * it lands. The wall of water in between comes in the island's own model, and runs like any river (Rapids).
 */
export function SeaHoles() {
  return SEA_HOLES.map(({ x, z, width, depth }) => (
    <group key={`${x} ${z}`} position={[x, 0, z]}>
      <mesh rotation={FLAT} position={[0, MIST_DEPTH, 0]} scale={[width * MIST_FIT, depth * MIST_FIT, 1]} material={materials().mist} renderOrder={4} raycast={() => null}>
        <circleGeometry args={[1, 48]} />
      </mesh>
      <mesh rotation={FLAT} position={[0, -0.75, 0]} scale={[width * REACH, depth * REACH, 1]} material={materials().lip} renderOrder={4} raycast={() => null}>
        <ringGeometry args={[0.94 / REACH, 1, 72]} />
      </mesh>
    </group>
  ));
}
