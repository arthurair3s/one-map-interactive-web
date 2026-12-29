"use client";

import * as THREE from "three";
import { NOISE_GLSL } from "./noise";
import { createSeaMaterial } from "./useSeaMaterial";

/** Everything the water needs to know comes with the mesh, one pair per UV (Stream, in 3d/scripts/kit.py, docs repo). */
const vertex = /* glsl */ `
  #include <fog_pars_vertex>
  attribute vec2 uv1;
  attribute vec2 uv2;
  varying vec2 vRun;
  varying vec2 vLook;
  varying vec2 vPlace;

  void main() {
    vRun = uv;
    vLook = uv1;
    vPlace = uv2;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uWater;
  uniform vec3 uLight;
  uniform vec3 uFoam;
  /** In a current, how far to the side and how far along, in world units. In a whirlpool, the place in it, from -1 to 1. */
  varying vec2 vRun;
  /** How much of it shows, and what it's doing: falling (1), climbing (0), or crossing flat land (-1), wide and slow. */
  varying vec2 vLook;
  /** From bank to bank, -1 to 1, and how far it is from having banks at all: 0 in a canal, 1 in the open. In a whirlpool, from the middle to the rim, and 2. */
  varying vec2 vPlace;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  const float LOOP = 64.0;

  /** noise() that repeats every so many cells: the clock can run for hours, and a circle closes. */
  float ripple(vec2 p, vec2 loop) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    vec2 lo = mod(i, loop);
    vec2 hi = mod(i + 1.0, loop);
    return mix(mix(hash(lo), hash(vec2(hi.x, lo.y)), u.x), mix(hash(vec2(lo.x, hi.y)), hash(hi), u.x), u.y);
  }

  /** Something the current carries: as wide as size, and that many times longer. */
  float carried(vec2 run, float size, float longer, float speed, float seed) {
    float cell = size * longer;
    return ripple(vec2(run.x / size + seed, run.y / cell - mod(uTime * speed / cell, LOOP)), vec2(LOOP));
  }

  /** The same in a whirlpool: every streak is an arm that turns and winds into the middle. */
  float winding(float turn, float inward, float arms, float seed) {
    float across = inward * arms * 0.56 + arms * turn + mod(uTime * 0.13 * arms, arms * 4.0);
    float around = (turn - mod(uTime * 0.2, 1.0)) * arms * 1.5;
    return ripple(vec2(across + seed, around), vec2(arms, arms * 1.5));
  }

  void main() {
    float shown = vLook.x;
    float falling = max(vLook.y, 0.0);
    float calm = clamp(-vLook.y, 0.0, 1.0);
    float side = abs(vPlace.x);
    bool whirl = vPlace.y > 1.5;
    float open = whirl ? 0.0 : abs(vPlace.y);

    // Three sizes of streaks, from the broad to the fine.
    float a;
    float b;
    float c;
    float eye = 0.0;
    if (whirl) {
      float turn = atan(vRun.y, vRun.x) / 6.2831853 + 0.5;
      float inward = log(max(length(vRun), 0.03)) + (noise(vRun * 5.0 + 3.0) - 0.5) * 0.12;
      a = winding(turn, inward, 6.0, 3.0);
      b = winding(turn, inward, 14.0, 11.0);
      c = winding(turn, inward, 28.0, 23.0);
      eye = 1.0 - smoothstep(0.05, 0.3, side);
      // The arms get too thin to be drawn in there: they melt into one dark hole.
      float thin = 1.0 - smoothstep(0.06, 0.22, side);
      b = mix(b, 0.45, thin);
      c = mix(c, 0.45, thin);
    } else {
      // A river takes minutes to cross a kingdom; a mountain torrent, seconds.
      float speed = mix(mix(95.0, 200.0, falling), 5.0, calm);
      float longer = mix(mix(3.0, 3.8, falling), 5.0, calm);
      vec2 run = vRun;
      run.x += (carried(run, 34.0, 1.6, speed * 0.9, 31.0) - 0.5) * 16.0;
      a = carried(run, 13.0, longer, speed, 3.0);
      b = carried(run, 6.5, longer, speed * 1.18, 11.0);
      c = carried(run, 3.6, longer, speed * 1.3, 23.0);
    }

    // A heavy, smooth current: broad light over dark water, and hardly any foam, most of it on the banks.
    float body = a * 0.6 + b * 0.4;
    float rough = a * 0.5 + b * 0.33 + c * 0.17;
    // On flat land nothing breaks the surface: the same light, but faint, and next to no foam.
    body = mix(body, 0.42 + (body - 0.5) * 0.5, calm);
    float bank = whirl ? 0.0 : smoothstep(0.55, 1.0, side) * (1.0 - open);
    float landing = falling * open;
    float foam = smoothstep(0.5, 0.95, rough + bank * 0.45 + falling * 0.08 + landing * 0.16 - 0.05) * 0.8 * (1.0 - eye * 0.7) * (1.0 - calm * 0.9);

    vec3 color = mix(uDeep, uWater, smoothstep(0.25, 0.72, body));
    color = mix(color, uLight, smoothstep(0.45, 0.85, body) * 0.75);
    color = mix(color, uDeep * 0.6, eye * 0.85);
    color = mix(color, uFoam, foam);

    // Without banks there's no edge either: only what the current drags along shows, less and less.
    float water = mix(1.0, 0.45, open) * (1.0 - open * smoothstep(0.35, 1.0, side));
    float alpha = shown * max(water, foam * (1.0 - open * smoothstep(0.7, 1.0, side)));
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Shared by all the running water on the map, and kept for the whole session. */
let shared: THREE.ShaderMaterial | null = null;
const rapidsMaterial = () =>
  (shared ??= createSeaMaterial({
    vertex,
    fragment,
    values: {
      uDeep: new THREE.Color("#0c63ad"),
      uWater: new THREE.Color("#1a8ed7"),
      uLight: new THREE.Color("#82d4f7"),
      uFoam: new THREE.Color("#f2fbff"),
    },
    haze: true,
  }));

/**
 * Water that runs: up a canal, down a slope, round a whirlpool, out into the sea. It comes inside a
 * model's basic layer as an object called "flow", which already says where the water goes at every
 * point, so a river on another island needs nothing here — LayeredModel picks it up.
 */
export function Rapids({ stream }: { stream: THREE.Mesh }) {
  return (
    <mesh
      geometry={stream.geometry}
      position={stream.position}
      quaternion={stream.quaternion}
      scale={stream.scale}
      material={rapidsMaterial()}
      renderOrder={3}
      raycast={() => null}
    />
  );
}
