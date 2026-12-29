"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { bubblesOf, type BubbleField } from "./bubbleField";
import { createSeaMaterial } from "./useSeaMaterial";

const vertex = /* glsl */ `
  #include <fog_pars_vertex>
  attribute vec3 aPlace;
  /** Radius, seconds to reach the top, where on the way it starts, which way it sways. */
  attribute vec4 aOwn;
  uniform float uTime;
  uniform float uTop;
  varying vec2 vAt;
  varying float vShow;
  varying float vOwn;

  void main() {
    float way = fract(uTime / aOwn.y + aOwn.z);
    float rise = way * uTop;
    vec3 center = aPlace + vec3(sin(uTime * 0.31 + aOwn.w) * 3.5, rise, cos(uTime * 0.23 + aOwn.w * 1.7) * 3.5);
    float grown = smoothstep(0.0, 0.12, way);
    vShow = grown * (1.0 - smoothstep(0.86, 1.0, way));
    vOwn = aOwn.w;
    vAt = position.xy * 2.0;
    vec4 mvPosition = viewMatrix * vec4(center, 1.0);
    // From far away a small one would be a speck that flickers: it isn't there until it's a few pixels wide.
    vShow *= smoothstep(0.0016, 0.0036, aOwn.x / -mvPosition.z);
    mvPosition.xy += position.xy * 2.0 * aOwn.x * mix(0.35, 1.0, grown);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vAt;
  varying float vShow;
  varying float vOwn;
  #include <fog_pars_fragment>

  void main() {
    float r = length(vAt);
    if (r > 1.0) discard;
    float edge = 1.0 - fwidth(r) * 1.5;
    float rim = pow(r, 5.0);
    float shine = smoothstep(0.30, 0.0, length((vAt - vec2(-0.42, 0.46)) * vec2(1.0, 1.35)));
    // A second light, small, on the other side.
    float glint = smoothstep(0.13, 0.0, length(vAt - vec2(0.45, -0.48)));
    // The film of soap: pinks, blues and greens that run into each other along the rim.
    float turn = atan(vAt.y, vAt.x) + vOwn + uTime * 0.15;
    vec3 film = 0.5 + 0.5 * cos(turn * 2.0 + vec3(0.0, 2.1, 4.2) + r * 3.0);
    vec3 color = mix(vec3(0.86, 0.97, 1.0), mix(vec3(1.0), film, 0.45), rim);
    float alpha = (0.17 + rim * 0.75) * (1.0 - smoothstep(edge, 1.0, r)) + shine * 0.75 + glint * 0.5;
    gl_FragColor = vec4(mix(color, vec3(1.0), clamp(shine + glint, 0.0, 1.0)), min(alpha, 0.95) * vShow);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Soap bubbles that are born small, rise swaying and fade away high up, over and over. All of them in a single draw. */
export function Bubbles({ x, y, z, width, depth, top, count, radius, seconds }: BubbleField) {
  const [minRadius, maxRadius] = radius;
  const [minSeconds, maxSeconds] = seconds;
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry();
    const shape = new THREE.InstancedBufferGeometry();
    const all = bubblesOf({ x, y, z, width, depth, top, count, radius: [minRadius, maxRadius], seconds: [minSeconds, maxSeconds] });
    shape.index = plane.index;
    shape.setAttribute("position", plane.getAttribute("position"));
    shape.setAttribute("aPlace", new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((one) => [one.x, one.y, one.z])), 3));
    shape.setAttribute("aOwn", new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((one) => [one.radius, one.seconds, one.start, one.sway])), 4));
    shape.instanceCount = all.length;
    // The plane says nothing of where they go: without this they would vanish at the edge of the screen.
    shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y + top / 2, z), Math.hypot(width, depth, top) / 2 + maxRadius);
    return shape;
  }, [x, y, z, width, depth, top, count, minRadius, maxRadius, minSeconds, maxSeconds]);
  const material = useMemo(() => createSeaMaterial({ vertex, fragment, haze: true, values: { uTop: top } }), [top]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return <mesh geometry={geometry} material={material} renderOrder={8} raycast={() => null} />;
}
