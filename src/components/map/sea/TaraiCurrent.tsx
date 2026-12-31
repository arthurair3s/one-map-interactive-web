"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sidesOf, type GateCurrent } from "./gateCurrent";
import { mistTexture } from "./mistTexture";
import { createSeaMaterial } from "./useSeaMaterial";

const field = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uBanks;
  uniform vec2 uMiddle;
  /** One per side: which way is out, and one over how far it is. */
  uniform vec3 uSides[3];
  uniform vec3 uDeep;
  uniform vec3 uLight;
  uniform vec3 uFoam;
  varying vec2 vWorld;
  varying vec2 vUv;
  #include <fog_pars_fragment>

  float side(vec2 q, vec3 s) {
    float t = max(dot(q, s.xy) * s.z, 0.0);
    t *= t;
    return t * t * t;
  }

  /** 0 in the middle, 1 on the triangle: a triangle with soft corners, rounder and rounder towards the middle. */
  float levelAt(vec2 q) {
    float corner = pow(side(q, uSides[0]) + side(q, uSides[1]) + side(q, uSides[2]), 1.0 / 6.0);
    return mix(length(q) / 180.0, corner, smoothstep(0.1, 0.75, corner));
  }

  /** How far around, from 0 to 1. The water goes towards less. */
  float turnAt(vec2 q) { return atan(q.y, q.x) / 6.2831853 + 0.5; }

  /** What the water carries around: streaks from a picture, "wide" of them across, wound "arms" times. */
  float carried(float turn, float inward, float wide, float arms, float speed, float seed) {
    vec2 at = vec2(turn + uTime * speed + seed, inward * wide - turn * arms + uTime * speed * 0.8 + seed);
    // Where the circle closes the turn jumps from 1 to 0: the other half's slope is the right one there.
    float other = fract(turn + 0.5);
    vec2 before = vec2(other, inward * wide - other * arms);
    vec2 now = vec2(turn, inward * wide - turn * arms);
    vec2 dx = abs(dFdx(turn)) < abs(dFdx(other)) ? dFdx(now) : dFdx(before);
    vec2 dy = abs(dFdy(turn)) < abs(dFdy(other)) ? dFdy(now) : dFdy(before);
    return textureGrad(uBanks, at, dx, dy).r;
  }

  void done(vec3 color, float alpha) {
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Dark water turning, with a few torn streaks of foam: on the edges, and again where it goes down. */
const foamy = /* glsl */ `
  ${field}
  void main() {
    vec2 q = vWorld - uMiddle;
    float wobble = texture2D(uBanks, vWorld * 0.0011 + uTime * 0.002).g - 0.47;
    float level = levelAt(q) + wobble * 0.16;
    if (level > 1.3) discard;
    float turn = turnAt(q);
    float inward = log(max(level, 0.04));

    float broad = carried(turn, inward, 0.6, 1.0, 0.022, 0.13);
    float fine = carried(turn, inward, 1.5, 2.0, 0.034, 0.57);
    float eye = 1.0 - smoothstep(0.05, 0.3, level);

    float inside = 1.0 - smoothstep(0.82, 1.12, level + (broad - 0.47) * 0.35);
    // Most of the foam where the current rubs against the sea, and again where it goes down.
    float rough = broad * 0.45 + fine * 0.55 + 0.09 * smoothstep(0.6, 0.95, level) * (1.0 - smoothstep(1.0, 1.2, level)) + 0.06 * smoothstep(0.5, 0.2, level);
    float foam = smoothstep(0.55, 0.8, rough) * (1.0 - smoothstep(0.98, 1.18, level)) * (1.0 - eye);

    vec3 color = mix(uDeep, uLight, smoothstep(0.36, 0.68, broad) * 0.6);
    color = mix(color, uDeep * 0.4, eye * 0.75);
    float alpha = max(inside * 0.8, foam * 0.7);
    // Through the light blue on the way to white: straight from the dark one, thin foam comes out lilac.
    done(mix(color, mix(uLight, uFoam, foam * 0.8), foam * 0.8), alpha);
  }
`;

/** The loose whirls outside: small, and turning the other way, like gears on the edge of the big one. */
const eddy = /* glsl */ `
  ${field}
  void main() {
    vec2 q = (vUv - 0.5) * 2.0;   // north is up here and down in vWorld: that alone turns it the other way
    float level = length(q);
    if (level > 1.0) discard;
    float turn = turnAt(q);
    float inward = log(max(level, 0.05));
    float broad = carried(turn, inward, 0.35, 1.0, 0.07, uMiddle.x);
    float eye = 1.0 - smoothstep(0.05, 0.35, level);
    float shown = 1.0 - smoothstep(0.45, 1.0, level + (broad - 0.47) * 0.5);
    float foam = smoothstep(0.5, 0.68, broad + 0.08 * smoothstep(0.8, 0.3, level)) * shown * (1.0 - eye);
    vec3 color = mix(uDeep, uDeep * 0.5, eye);
    done(mix(color, mix(uLight, uFoam, foam * 0.7), foam * 0.7), max(shown * 0.35, foam * 0.55));
  }
`;

const COLORS = { uDeep: new THREE.Color("#00519b"), uLight: new THREE.Color("#2a97d8"), uFoam: new THREE.Color("#d9effa") };

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/**
 * The Tarai Current: the water that turns between the three Gates of Justice and winds into the middle, with a few small
 * whirls on its edges. It moves by the sea's own clock alone: for someone who asked for less motion, that clock
 * stands still (SeaClock) and the current is there, drawn but still.
 */
export function TaraiCurrent({ middle, gates, eddies }: GateCurrent) {
  const { water, whirls } = useMemo(() => {
    const make = (fragment: string, uMiddle: THREE.Vector2) =>
      createSeaMaterial({ fragment, haze: true, values: { ...COLORS, uBanks: mistTexture(), uMiddle, uSides: sidesOf({ middle, gates }) } });
    return { water: make(foamy, new THREE.Vector2(...middle)), whirls: eddies.map((_, i) => make(eddy, new THREE.Vector2(i * 0.37, 0))) };
  }, [middle, gates, eddies]);
  useEffect(() => () => [water, ...whirls].forEach((material) => material.dispose()), [water, whirls]);

  return (
    <>
      <mesh rotation={FLAT} position={[middle[0], -0.6, middle[1]]} material={water} renderOrder={1.5} raycast={() => null}>
        <planeGeometry args={[860, 760]} />
      </mesh>
      {eddies.map(([x, z, radius], i) => (
        <mesh key={`${x} ${z}`} rotation={FLAT} position={[x, -0.55, z]} scale={radius * 2} material={whirls[i]} renderOrder={1.6} raycast={() => null}>
          <planeGeometry />
        </mesh>
      ))}
    </>
  );
}
