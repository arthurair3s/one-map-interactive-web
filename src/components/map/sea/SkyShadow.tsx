"use client";

import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { createSeaMaterial } from "./useSeaMaterial";

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uShadow;
  varying vec2 vWorld;
  /** x: how dark it is here, from 0 at the edge to 1. */
  varying vec2 vUv;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  void main() {
    // The sea underneath keeps moving, and the edge of the shadow moves with it.
    float swell = noise(vWorld * 0.03 + uTime * 0.05) - 0.5 + (noise(vWorld * 0.09 - uTime * 0.09) - 0.5) * 0.4;
    float dark = smoothstep(0.0, 1.0, vUv.x + swell * 0.3 * (1.0 - abs(vUv.x * 2.0 - 1.0)));
    gl_FragColor = vec4(uShadow, dark * 0.6);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

let shared: THREE.ShaderMaterial | null = null;
const shadowMaterial = () => (shared ??= createSeaMaterial({ fragment, values: { uShadow: new THREE.Color("#04234f") }, haze: true }));

/**
 * The shadow an island in the sky casts on the water: what tells how high up it is. Its shape comes in the
 * model's basic layer, as an object called "shade" (shade(), in isle.py, docs repo), so nothing is worked out here.
 */
export function SkyShadow({ shape }: { shape: THREE.Mesh }) {
  return (
    <mesh
      geometry={shape.geometry}
      position={shape.position}
      quaternion={shape.quaternion}
      scale={shape.scale}
      material={shadowMaterial()}
      renderOrder={1}
      raycast={() => null}
    />
  );
}
