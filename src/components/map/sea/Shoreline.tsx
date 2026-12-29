"use client";

import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { SEA_HOLES_GLSL } from "./seaHoles";
import { createSeaMaterial } from "./useSeaMaterial";

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  varying vec2 vWorld;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}
  ${SEA_HOLES_GLSL}

  void main() {
    // 0 at the coast, 1 out at sea. Wobbles, so the foam doesn't trace the outline like a ruler.
    float wobble = noise(vWorld * 0.09) - 0.5;
    float away = vUv.y + wobble * 0.16;
    if (away > 1.0 || overHole(vWorld)) discard;

    // Waves come in one after another: each front is sharp towards the land, and leaves a tail.
    float travel = away * 2.4 + uTime * 0.32 + noise(vWorld * 0.02) * 1.6;
    float front = fract(travel);
    float wave = smoothstep(0.0, 0.07, front) * (1.0 - smoothstep(0.1, 0.38, front));
    float broken = smoothstep(0.3, 0.62, noise(vWorld * 0.12 + floor(travel) * 7.3));
    wave *= broken * pow(max(1.0 - away, 0.0), 1.1);

    // The water that runs up the beach and slides back.
    float reach = 0.13 + 0.07 * sin(uTime * 0.85 + noise(vWorld * 0.03) * 9.0);
    float wash = 1.0 - smoothstep(reach * 0.45, reach, away);

    float foam = clamp(wave * 0.95 + wash * 0.85, 0.0, 1.0);
    float shallow = 0.42 * pow(max(1.0 - away, 0.0), 1.5);
    float alpha = foam + shallow * (1.0 - foam);
    gl_FragColor = vec4(mix(uShallow, uFoam, foam / max(alpha, 0.001)), alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Shared by every coast on the map, and kept for the whole session. */
let shared: THREE.ShaderMaterial | null = null;
const shoreMaterial = () =>
  (shared ??= createSeaMaterial({
    fragment,
    values: { uShallow: new THREE.Color("#3fb6cf"), uFoam: new THREE.Color("#f3fbff") },
    haze: true,
  }));

/**
 * Waves breaking on a coast. The strip of sea comes inside every model's basic layer, as an object
 * called "shore" (3d/scripts/shoreline.py, docs repo), so any new island gets its waves for free —
 * LayeredModel picks it up, there's nothing to configure.
 */
export function Shoreline({ strip }: { strip: THREE.Mesh }) {
  return (
    <mesh
      geometry={strip.geometry}
      position={strip.position}
      quaternion={strip.quaternion}
      scale={strip.scale}
      material={shoreMaterial()}
      renderOrder={2}
      raycast={() => null}
    />
  );
}
