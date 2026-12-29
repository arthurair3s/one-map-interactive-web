"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CLOUD_LIGHT, CLOUD_SHADE, CLOUD_SHADOW } from "./puffs";
import { blow, cloudsOver, MAX_CLOUDS } from "./softClouds";
import { createSeaMaterial } from "./useSeaMaterial";

/** Where the wind blows to: the way the clouds at the edge of the map drift. */
const WIND = new THREE.Vector2(0.95, 0.31);

const fragment = /* glsl */ `
  #define MAX_CLOUDS ${MAX_CLOUDS}
  uniform float uTime;
  uniform vec4 uClouds[MAX_CLOUDS];
  uniform float uDensities[MAX_CLOUDS];
  uniform int uCount;
  /** softClouds.ts, blow(): -1 yet to come, 0 here, 1 gone. */
  uniform float uPhase;
  uniform vec2 uWind;
  uniform float uTravel;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform vec3 uShadow;
  varying vec2 vWorld;

  /** A die for whole numbers: 'hash' of noise.ts repeats itself every few cells, which shows here. */
  float dice(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  /** Rounded heaps, packed at random: how close the nearest center is. 0 to 1. */
  float heaps(vec2 p) {
    vec2 cell = floor(p);
    float most = 0.0;
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        vec2 id = cell + vec2(float(i), float(j));
        vec2 off = p - id - 0.5 - (vec2(dice(id), dice(id + 7.7)) - 0.5) * 0.8;
        // Added up instead of picking one, so they melt together with no crease.
        most += exp(-dot(off, off) * 3.6);
      }
    }
    return min(1.0, most * 0.75);
  }

  /** The bumpy top of a cumulus: heaps on heaps, each layer turned so no direction stands out. */
  float billow(vec2 p) {
    const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 q = turn * p;
    vec2 r = turn * turn * p * 2.3 + 5.1;
    return heaps(q) * 0.62 + heaps(r) * 0.38;
  }

  /** How thick a cloud is at a point. 'at' is 1 long at its reach. A handful of round heaps run into
   *  each other; which ones, and how big, is what makes each cloud its own. */
  float thickness(vec2 at, vec2 grain, float own) {
    float empty = 1.0 - pow(max(0.0, 1.0 - dot(at, at) / 0.66), 1.5) * 0.9;
    for (int k = 0; k < 6; k++) {
      float pick = own * 7.0 + float(k);
      float angle = (float(k) + dice(vec2(pick, 1.3)) * 0.8) * 1.047 + own * 2.1;
      vec2 heap = at - vec2(cos(angle), sin(angle)) * (0.42 + dice(vec2(pick, 5.1)) * 0.2);
      float radius = 0.3 + dice(vec2(pick, 8.7)) * 0.24;
      float bump = max(0.0, 1.0 - dot(heap, heap) / (radius * radius));
      empty *= 1.0 - bump * bump * 0.8;
    }
    return 1.0 - empty + (billow(grain) - 0.6) * 0.5;
  }

  void main() {
    vec3 color = vec3(0.0);
    float alpha = 0.0;
    float shadow = 0.0;

    for (int i = 0; i < MAX_CLOUDS; i++) {
      if (i >= uCount) break;
      vec4 cloud = uClouds[i];
      // Hovering, neither it nor its shadow gets further than this, sway included.
      if (uPhase == 0.0 && distance(vWorld, cloud.xy) > 2.0 * max(cloud.z, cloud.w)) continue;
      float own = float(i) + 1.0;
      float size = min(cloud.z, cloud.w);

      // The gust reaches each one at its own moment, and picks up speed.
      float wait = dice(vec2(own, 2.9)) * 0.4;
      float gone = clamp((abs(uPhase) - wait) / (1.0 - 0.4), 0.0, 1.0);
      vec2 blown = uWind * sign(uPhase) * pow(gone, 1.7) * uTravel * (0.8 + dice(vec2(own, 6.1)) * 0.5);
      float left = 1.0 - smoothstep(0.5, 1.0, gone);
      if (left <= 0.0) continue;

      // Hovering: it wanders and slowly swells and shrinks, so the gaps between them come and go.
      float pace = 0.7 + dice(vec2(own, 4.4)) * 0.6;
      vec2 sway = vec2(sin(uTime * 0.11 * pace + own * 2.4), cos(uTime * 0.085 * pace + own * 4.1)) * size * vec2(0.3, 0.18);
      float swell = 1.0 + 0.1 * sin(uTime * 0.13 * pace + own * 1.9);
      vec2 away = vWorld - cloud.xy - sway - blown;
      // The wind draws it out as it leaves.
      float along = dot(away, uWind);
      away -= uWind * along * (1.0 - 1.0 / (1.0 + gone * 0.5));

      vec2 below = (away - size * vec2(0.16, 0.24)) / (cloud.zw * swell);
      float shade = (1.0 - smoothstep(0.35, 1.0, length(below))) * left;
      shadow = max(shadow, shade);
      // It also falls on the clouds underneath, which is what tells one from the next.
      color = mix(color, uShade * 0.93, shade * 0.5);

      vec2 at = away / (cloud.zw * swell);
      if (dot(at, at) > 1.5) continue;
      vec2 grain = away * 2.6 / size + own * 13.7 + uTime * 0.012;
      float here = thickness(at, grain, own);
      float body = smoothstep(0.14, 0.72, here) * smoothstep(1.15, 0.8, length(at)) * uDensities[i] * left;
      if (body < 0.004) continue;

      // Lit from the top left: a slope that faces that way is bright, the other side is in shade.
      vec2 towards = vec2(-0.55, -0.83) * 0.13;
      float slope = here - thickness(at + towards * size / cloud.zw, grain + towards * 2.6, own);
      vec3 tint = mix(uShade, uLight, clamp(0.72 + slope * 1.5 + (here - 0.8) * 0.3, 0.0, 1.0));

      color = mix(color, tint, body / max(body + alpha * (1.0 - body), 0.001));
      alpha = body + alpha * (1.0 - body);
    }

    shadow *= 0.2 * (1.0 - alpha);
    float total = alpha + shadow;
    if (total < 0.004) discard;
    gl_FragColor = vec4(mix(uShadow, color, alpha / total), total);
    #include <colorspace_fragment>
  }
`;

interface Props {
  /** Center and size of what they hover over, in world units. y: how high it is, for an island in the sky. */
  area: { x: number; y?: number; z: number; width: number; depth: number };
  /** Whether they're there. When it changes, the wind blows them away or brings them. */
  covering: boolean;
}

/** A few soft clouds hovering over a part of the map (softClouds.ts places them), thin enough to
 *  almost see through. For weather that closes off a whole sea, there's CloudCover. */
export function SoftClouds({ area: { x, y = 0, z, width, depth }, covering }: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  // For someone who asked the system for less motion there's no gust: they're there or they aren't.
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const travel = Math.max(width, depth) * 0.9 + 60;

  const material = useMemo(() => {
    const clouds = cloudsOver({ x, z, width, depth });
    const slots = Array.from({ length: MAX_CLOUDS }, (_, index) => clouds[index]);

    return createSeaMaterial({
      fragment,
      values: {
        uClouds: slots.map((cloud) =>
          cloud ? new THREE.Vector4(cloud.x, cloud.z, cloud.radiusX, cloud.radiusZ) : new THREE.Vector4(0, 0, 1, 1),
        ),
        uDensities: slots.map((cloud) => cloud?.density ?? 0),
        uCount: clouds.length,
        // Not a phase: not drawn yet. The first frame puts them where they should be, with no show.
        uPhase: NaN,
        uWind: WIND,
        uTravel: travel,
        uLight: new THREE.Color(CLOUD_LIGHT),
        uShade: new THREE.Color(CLOUD_SHADE),
        uShadow: new THREE.Color(CLOUD_SHADOW),
      },
      overEverything: true,
    });
  }, [x, z, width, depth, travel]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    if (!mesh.current) return;
    const { uPhase } = (mesh.current.material as THREE.ShaderMaterial).uniforms;

    uPhase.value = still || Number.isNaN(uPhase.value) ? (covering ? 0 : 1) : blow(uPhase.value, covering, Math.min(delta, 0.1));
    mesh.current.visible = Math.abs(uPhase.value) < 1;
  });

  return (
    <mesh
      ref={mesh}
      position={[x, y + 2, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[width * 2 + travel * 2.8, depth * 2 + travel * 1.2, 1]}
      material={material}
      renderOrder={500}
      raycast={() => null}
    >
      <planeGeometry />
    </mesh>
  );
}
