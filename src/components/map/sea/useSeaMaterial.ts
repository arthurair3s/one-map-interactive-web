import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { seaTime } from "./seaTime";

/** World position on the map plane (x, z) for the fragment shader, plus what the haze needs. */
export const WORLD_VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec2 vWorld;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

type Values = Record<string, number | THREE.Texture | THREE.Matrix4 | THREE.Color | THREE.Vector2 | THREE.Vector4 | THREE.Vector3[] | THREE.Vector4[] | number[]>;

interface SeaMaterialOptions {
  fragment: string;
  /** For a shape that isn't a flat sheet over the map. */
  vertex?: string;
  /** Extra uniforms. Must be stable (module constant or useMemo): a new object rebuilds the shader. */
  values: Values;
  /** Fades with the horizon, like the models do. */
  haze?: boolean;
  /** Flat layers over the water don't hide each other; the water itself does. */
  solid?: boolean;
  /** Drawn over whatever stands there, instead of being cut by it. */
  overEverything?: boolean;
}

export function createSeaMaterial({ fragment, vertex = WORLD_VERTEX, values, haze = false, solid = false, overEverything = false }: SeaMaterialOptions) {
  const uniforms: Record<string, THREE.IUniform> = {
    ...(haze ? THREE.UniformsUtils.clone(THREE.UniformsLib.fog) : {}),
    ...Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }])),
  };
  // After the clone: every material has to point at the very same clock.
  uniforms.uTime = seaTime;

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    fog: haze,
    transparent: !solid,
    depthWrite: solid,
    depthTest: !overEverything,
  });
}

/** A shader material tied to the sea's clock, disposed with the component that asked for it. */
export function useSeaMaterial({ fragment, values, haze, solid, overEverything }: SeaMaterialOptions) {
  const material = useMemo(
    () => createSeaMaterial({ fragment, values, haze, solid, overEverything }),
    [fragment, values, haze, solid, overEverything],
  );
  useEffect(() => () => material.dispose(), [material]);

  return material;
}
