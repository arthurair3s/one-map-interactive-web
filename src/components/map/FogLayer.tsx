"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { WikiMapItem } from "@/types/wiki";
import { fogAreas, type FogArea } from "./fogAreas";
import { ISLAND_WORLD_RADIUS } from "./IslandNode";

// Literal colors, like the island's: they belong to the 3D world, not to the interface.
const LIGHT = new THREE.Color("#f6f9fb");
const SHADE = new THREE.Color("#dce7ee");

const PEAK_OPACITY = 0.95;
/** Slow on purpose: it covers the moment the model underneath is still loading. */
const FADE_SPEED = 1.2;
/** The quad is bigger than the area: the billowing edge needs room past the radius. */
const QUAD_MARGIN = 1.5;

const vertexShader = /* glsl */ `
  varying vec2 vLocal;
  varying vec2 vWorld;

  void main() {
    vLocal = position.xy * ${(QUAD_MARGIN * 2).toFixed(1)};
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Noise in world coordinates, not per patch: neighboring patches read as one bank of fog.
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uPresence;
  uniform vec3 uLight;
  uniform vec3 uShade;
  varying vec2 vLocal;
  varying vec2 vWorld;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      sum += amplitude * noise(p);
      p = p * 2.03 + 17.7;
      amplitude *= 0.5;
    }
    return sum;
  }

  void main() {
    vec2 drift = vec2(uTime * 0.05, uTime * 0.018);
    float billow = fbm(vWorld * 0.038 + drift);
    float wisps = fbm(vWorld * 0.06 - drift * 1.4 + billow * 1.2);

    // Clearing also pulls the edge inwards, so the fog opens up instead of just dimming.
    float edge = length(vLocal) + (billow - 0.47) * 0.75 + (1.0 - uPresence) * 0.5;
    float body = smoothstep(1.18, 0.55, edge);
    float alpha = body * mix(0.92, 1.0, smoothstep(0.25, 0.65, wisps)) * uPresence * ${PEAK_OPACITY.toFixed(2)};
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(mix(uShade, uLight, smoothstep(0.28, 0.62, wisps)), alpha);
    #include <colorspace_fragment>
  }
`;

function FogPatch({ area, still }: { area: FogArea & { up: boolean }; still: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  // Starts where it should end up: only a change along the timeline is worth animating.
  const [initial] = useState(() => (area.up ? 1 : 0));

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPresence: { value: initial },
      uLight: { value: LIGHT },
      uShade: { value: SHADE },
    }),
    [initial],
  );

  useFrame(({ clock }, delta) => {
    if (!mesh.current) return;
    const { uTime, uPresence } = (mesh.current.material as THREE.ShaderMaterial).uniforms;

    uPresence.value = THREE.MathUtils.damp(uPresence.value, area.up ? 1 : 0, FADE_SPEED, delta);
    mesh.current.visible = uPresence.value > 0.01;
    if (!still) uTime.value = clock.elapsedTime;
  });

  return (
    // depthTest off: the fog lies over whatever stands there, instead of being cut by the
    // hills around it. Drawn after the models and before the ring and the names.
    <mesh
      ref={mesh}
      position={[area.x, (area.y ?? 0) + 3, area.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[area.radiusX * 2 * QUAD_MARGIN, area.radiusZ * 2 * QUAD_MARGIN, 1]}
      renderOrder={500}
    >
      <planeGeometry />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

/** Soft, slow fog over the parts of the map that should stay hidden (fogAreas.ts). It has
 *  no name and takes no clicks: from the outside, there's just weather there. Unlike
 *  CloudsLayer, which drifts across the screen, this one is pinned to the map. */
export function FogLayer({ islands, activeArcOrder }: { islands: WikiMapItem[]; activeArcOrder: number }) {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const areas = useMemo(() => fogAreas(islands, activeArcOrder, ISLAND_WORLD_RADIUS), [islands, activeArcOrder]);

  return (
    <>
      {areas.map((area) => (
        <FogPatch key={area.id} area={area} still={still} />
      ))}
    </>
  );
}
