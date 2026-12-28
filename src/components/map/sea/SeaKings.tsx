"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SEA_KING_SHAPES, SPINE, type SeaKingShape, seaKingAt, stretchOf } from "./seaKings";
import { seaTime } from "./seaTime";
import type { SeaArea } from "./StillWater";
import { createSeaMaterial } from "./useSeaMaterial";

/** Room ahead of the nose and behind the tail, for the blur. In body lengths. */
const MARGIN = 1.06;

/** Room to each side of the spine, at the chest and at the tail. No more than each one needs: where
 *  a wide sheet bends, it folds over itself. */
const ROOM: Record<SeaKingShape, [number, number]> = {
  mottled: [0.24, 0.12],
  armored: [0.14, 0.06],
  birdy: [0.13, 0.07],
  googly: [0.31, 0.2],
  scaly: [0.13, 0.08],
  topknot: [0.15, 0.1],
  jutting: [0.25, 0.14],
  moray: [0.09, 0.07],
};

// Silhouettes seen through the water, nose at x = 0.5 and tail at x = -0.5. They follow the Sea Kings the
// Straw Hats run into in the Calm Belt (chapter 101, seen again in 647 and 648) and the Lord of the Coast
// (chapter 1). Each shape says how far inside the body a point is, in body lengths. The deeper the animal, the softer and paler it looks.
export const SEA_KING_SHADER = /* glsl */ `
  uniform float uStroke;
  uniform float uShape;
  uniform float uGirth;
  /** 0 with the fins against the body, 1 with them open. */
  uniform float uSpread;
  uniform vec3 uShadow;
  varying vec2 vBody;
  varying float vPresence;

  /** How much of the pattern on its back shows at this point. */
  float pale = 0.0;

  float bump(float x, float at, float width) {
    float d = (x - at) / width;
    return exp(-d * d);
  }

  /** Inside a body w wide on each side of its spine. Where it has no width, there's no body. */
  float trunk(float w, float y) {
    return w < 0.003 ? -1.0 : w - abs(y);
  }

  /** Half the width of an oval between two points of the spine. */
  float oval(float x, float from, float to, float wide) {
    float t = (x - (from + to) * 0.5) / ((to - from) * 0.5);
    return wide * sqrt(max(0.0, 1.0 - t * t)) - step(1.0, abs(t));
  }

  /** A limb: a line that gets thinner from a to b. */
  float limb(vec2 p, vec2 a, vec2 b, float thick, float thin) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return mix(thick, thin, t) - length(p - a - ab * t);
  }

  /** A tuft of feathers or a webbed foot: a disc with a lobed edge. */
  float tuft(vec2 p, vec2 at, float r, float lobes) {
    vec2 d = p - at;
    return r * (1.0 + 0.16 * sin(atan(d.y, d.x) * lobes)) - length(d);
  }

  /** The largest: a blunt head, a body like a whale's drawn out into a tail, a ragged fin along it. */
  float mottled(float x, float y) {
    float w = 0.074 * pow(smoothstep(-0.5, 0.2, x), 0.75) * sqrt(max(0.0, 1.0 - pow(max(0.0, (x - 0.3) / 0.19), 2.0)));
    w += 0.011 * abs(sin(x * 34.0)) * smoothstep(-0.46, -0.3, x) * smoothstep(0.16, 0.0, x);
    float fins = limb(vec2(x, abs(y)), vec2(0.16, 0.055), mix(vec2(-0.01, 0.1), vec2(0.07, 0.175), uSpread), 0.026, 0.008);
    float fluke = limb(vec2(x, abs(y)), vec2(-0.44, 0.0), vec2(-0.495, 0.065), 0.016, 0.005);
    // Its pattern, big pale patches, shows even from up here.
    pale = 0.5 * smoothstep(0.25, 0.6, sin(x * 41.0 + sin(y * 60.0) * 1.6) * sin(y * 58.0 + x * 17.0 + 1.0)) * step(-0.36, x);
    return max(trunk(w * uGirth, y), max(fins, fluke));
  }

  /** The red one: a serpent of overlapping plates, spiked at every joint, with horns swept back. */
  float armored(float x, float y) {
    float joint = abs(sin(x * 44.0));
    float w = 0.031 * smoothstep(-0.5, -0.1, x) * (0.8 + 0.2 * joint) + 0.016 * pow(joint, 7.0) * smoothstep(-0.48, -0.2, x) * step(x, 0.3);
    w = max(w * step(x, 0.36), oval(x, 0.29, 0.5, 0.047));
    float horns = limb(vec2(x, abs(y)), vec2(0.36, 0.035), vec2(0.23, 0.095), 0.014, 0.003);
    return max(trunk(w * uGirth, y), horns);
  }

  /** Bird's head and beak on a long neck, and bunches of feathers down its body. */
  float birdy(float x, float y) {
    float w = 0.036 * smoothstep(-0.5, 0.0, x) * step(x, 0.12);
    w = max(w, 0.015 * step(0.1, x) * step(x, 0.42));
    w = max(w, oval(x, 0.36, 0.455, 0.028));
    float beak = limb(vec2(x, y), vec2(0.44, 0.0), vec2(0.497, 0.0), 0.014, 0.002);
    vec2 p = vec2(x, y);
    float plumes = max(tuft(p, vec2(0.12, 0.0), 0.072, 9.0), tuft(p, vec2(-0.03, 0.0), 0.056, 8.0));
    plumes = max(plumes, max(tuft(p, vec2(-0.17, 0.0), 0.045, 8.0), tuft(p, vec2(-0.3, 0.0), 0.034, 7.0)));
    return max(max(trunk(w * uGirth, y), beak), plumes);
  }

  /** Frog-like: bulging eyes at the corners of a wide head, four webbed feet and a long tail. */
  float googly(float x, float y) {
    vec2 p = vec2(x, abs(y));
    float tail = trunk(0.05 * smoothstep(-0.52, -0.1, x) * step(x, 0.0), y);
    float body = max(oval(x, -0.2, 0.3, 0.1), oval(x, 0.12, 0.46, 0.125)) * uGirth - abs(y);
    float eyes = 0.042 - length(p - vec2(0.36, 0.108 * uGirth));
    vec2 hand = mix(vec2(0.0, 0.15), vec2(0.2, 0.23), uSpread);
    vec2 foot = mix(vec2(-0.36, 0.13), vec2(-0.17, 0.22), uSpread);
    float fore = max(limb(p, vec2(0.1, 0.08), hand, 0.026, 0.014), tuft(p, hand, 0.032, 5.0));
    float hind = max(limb(p, vec2(-0.12, 0.07), foot, 0.03, 0.015), tuft(p, foot, 0.037, 5.0));
    return max(max(tail, body), max(eyes, max(fore, hind)));
  }

  /** Scales like a saw down both sides, a crocodile's snout and two tusks. */
  float scaly(float x, float y) {
    float w = 0.046 * smoothstep(-0.5, 0.05, x) + 0.018 * fract(x * 23.0) * smoothstep(-0.48, -0.25, x) * step(x, 0.24);
    w = max(w * step(x, 0.32), max(oval(x, 0.16, 0.42, 0.062), 0.034 * smoothstep(0.5, 0.44, x) * step(0.3, x)));
    float tusks = limb(vec2(x, abs(y)), vec2(0.4, 0.035), vec2(0.49, 0.08), 0.012, 0.003);
    return max(trunk(w * uGirth, y), tusks);
  }

  /** A thick, smooth serpent with a round head and three knobs on it, and a fan for a tail. */
  float topknot(float x, float y) {
    float w = 0.044 * smoothstep(-0.5, -0.05, x) * step(x, 0.38);
    w = max(w, oval(x, 0.27, 0.49, 0.068));
    w += 0.055 * smoothstep(-0.38, -0.47, x) * smoothstep(-0.505, -0.485, x);
    vec2 p = vec2(x, abs(y));
    float knobs = max(limb(p, vec2(0.33, 0.05), vec2(0.27, 0.105), 0.013, 0.02), limb(p, vec2(0.45, 0.0), vec2(0.485, 0.0), 0.016, 0.02));
    return max(trunk(w * uGirth, y), knobs);
  }

  /** All jaw: a spade of a mouth, wider than the body behind it. */
  float jutting(float x, float y) {
    vec2 p = vec2(x, abs(y));
    float w = max(oval(x, -0.28, 0.3, 0.082), 0.03 * smoothstep(-0.48, -0.15, x) * step(x, 0.0));
    float jaw = min(min(0.485 - 9.0 * y * y * abs(y) * 5.0 - 0.01 * abs(sin(y * 95.0)) - x, x - 0.13), mix(0.05, 0.115, smoothstep(0.13, 0.33, x)) * uGirth - abs(y)) + 0.012;
    float fins = limb(p, vec2(0.05, 0.06), mix(vec2(-0.12, 0.11), vec2(-0.02, 0.19), uSpread), 0.028, 0.01);
    float fluke = limb(p, vec2(-0.42, 0.0), vec2(-0.49, 0.085), 0.02, 0.007);
    return max(max(trunk(w * uGirth, y), jaw), max(fins, fluke));
  }

  /** The Lord of the Coast: a moray, with one soft fin rippling from its neck to the tip of its tail. */
  float moray(float x, float y) {
    float w = 0.026 * smoothstep(-0.505, -0.1, x) + 0.012 * bump(x, 0.38, 0.07);
    w += 0.012 * (0.6 + 0.4 * sin(x * 60.0 + uStroke * 2.0)) * smoothstep(0.26, 0.12, x) * smoothstep(-0.5, -0.38, x);
    return trunk(w * uGirth * (1.0 - smoothstep(0.42, 0.5, x)), y);
  }

  void main() {
    float x = vBody.x;
    float y = vBody.y;
    if (abs(x) > 0.5) discard;

    float inside;
    if (uShape < 0.5) inside = mottled(x, y);
    else if (uShape < 1.5) inside = armored(x, y);
    else if (uShape < 2.5) inside = birdy(x, y);
    else if (uShape < 3.5) inside = googly(x, y);
    else if (uShape < 4.5) inside = scaly(x, y);
    else if (uShape < 5.5) inside = topknot(x, y);
    else if (uShape < 6.5) inside = jutting(x, y);
    else inside = moray(x, y);

    float blur = mix(0.03, 0.006, vPresence);
    float alpha = smoothstep(-blur, blur * 0.6, inside) * vPresence * 0.62 * (1.0 - pale);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(uShadow, alpha);
    #include <colorspace_fragment>
  }
`;

/** Lays the drawing along the spine, so it bends with the body: fins, jaws and horns included. */
const SPINE_VERTEX = /* glsl */ `
  uniform float uLength;
  uniform vec2 uRoom;
  uniform vec3 uSpine[${SPINE}];
  varying vec2 vBody;
  varying float vPresence;

  void main() {
    int i = int((1.0 - uv.x) * ${SPINE - 1}.0 + 0.5);
    vec3 here = uSpine[i];
    vec2 ahead = normalize(uSpine[max(i - 1, 0)].xy - uSpine[min(i + 1, ${SPINE - 1})].xy);
    vPresence = here.z;
    vBody = vec2((uv.x - 0.5) * ${MARGIN}, (uv.y - 0.5) * 2.0 * mix(uRoom.y, uRoom.x, smoothstep(0.1, 0.6, uv.x)));
    // A little further than the nose and the tail, or the blur would be cut there.
    vec2 at = here.xy + (ahead * (uv.x - 0.5) * ${(MARGIN - 1).toFixed(2)} + vec2(ahead.y, -ahead.x) * vBody.y) * uLength;
    gl_Position = projectionMatrix * viewMatrix * vec4(at.x, -0.5, at.y, 1.0);
  }
`;

/**
 * Sea Kings passing under the surface: shadows that come up, swim for a while and sink again.
 * They need nothing but an area, so they work under any sea. Where and when each one is comes
 * from seaKings.ts; this only draws it.
 */
export function SeaKings({ area, count = 8, odds = 1, seed = 0, color = "#0d3a52" }: {
  area: SeaArea;
  /** How many could be there. */
  count?: number;
  /** Chance of each one showing up in its turn, from 0 to 1. Low odds make a sighting an event. */
  odds?: number;
  /** Another number, another set of animals: two belts shouldn't move in step. */
  seed?: number;
  color?: string;
}) {
  const group = useRef<THREE.Group>(null);
  // Every visit draws its own: coming back shouldn't replay the same sightings.
  const [visit] = useState(() => Math.random() * 1000);
  const homes = useMemo(() => Array.from({ length: count }, (_, i) => stretchOf(area, i, count)), [area, count]);
  const materials = useMemo(
    () =>
      Array.from({ length: count }, () =>
        createSeaMaterial({
          fragment: SEA_KING_SHADER,
          vertex: SPINE_VERTEX,
          values: {
            uShape: 0,
            uGirth: 1,
            uStroke: 0,
            uSpread: 0,
            uLength: 1,
            uRoom: new THREE.Vector2(),
            uSpine: Array.from({ length: SPINE }, () => new THREE.Vector3()),
            uShadow: new THREE.Color(color),
          },
        }),
      ),
    [count, color],
  );
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  useFrame(() => {
    group.current?.children.forEach((mesh, i) => {
      const { length, shape, girth, stroke, spread, spine } = seaKingAt(i, seaTime.value, area, { seed: seed + visit, stretch: homes[i], odds });
      mesh.visible = spine.some(({ presence }) => presence > 0.01);
      if (!mesh.visible) return;

      const { uniforms } = materials[i];
      uniforms.uShape.value = SEA_KING_SHAPES.indexOf(shape);
      uniforms.uGirth.value = girth;
      uniforms.uStroke.value = stroke;
      uniforms.uSpread.value = spread;
      uniforms.uLength.value = length;
      uniforms.uRoom.value.set(...ROOM[shape]);
      spine.forEach((point, n) => uniforms.uSpine.value[n].set(point.x, point.z, point.presence));
    });
  });

  return (
    <group ref={group}>
      {materials.map((material, i) => (
        <mesh key={i} material={material} renderOrder={3} visible={false} frustumCulled={false}>
          <planeGeometry args={[1, 1, SPINE - 1, 6]} />
        </mesh>
      ))}
    </group>
  );
}
