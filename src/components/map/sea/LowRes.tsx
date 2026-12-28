"use client";

import { useFBO } from "@react-three/drei";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useState, type ReactNode } from "react";
import * as THREE from "three";

/** It covers the screen, wherever the camera is. */
const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uLayer;
  varying vec2 vUv;
  void main() {
    // What was drawn over nothing comes multiplied by its own opacity.
    vec4 layer = texture2D(uLayer, vUv);
    if (layer.a < 0.004) discard;
    gl_FragColor = vec4(layer.rgb / layer.a, layer.a);
    #include <colorspace_fragment>
  }
`;

/**
 * Draws what's inside on a picture smaller than the screen, and stretches it over the map. For soft things
 * with an expensive shader, like clouds: the cost goes by the pixel, and a sharp screen has up to four times
 * as many of them to show the same soft edge. Not for models or letters, which would come out blurred.
 *
 * It knows nothing of the depth of the map: what's inside is drawn over everything that comes before
 * `renderOrder`. It has to come after the camera in the tree, or it would lag a frame behind it.
 */
export function LowRes({ scale, renderOrder, children }: {
  /** Pixels of the picture per CSS pixel. The same on every screen, however sharp. */
  scale: number;
  renderOrder: number;
  children: ReactNode;
}) {
  const [scene] = useState(() => new THREE.Scene());
  const size = useThree((state) => state.size);
  const target = useFBO(Math.ceil(size.width * scale), Math.ceil(size.height * scale), {
    // In 8 bits the soft shadows would show steps: here colors aren't in the screen's own curve yet.
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const uniforms = useMemo(() => ({ uLayer: { value: target.texture } }), [target]);

  useFrame(({ gl, camera }) => {
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
  });

  return (
    <>
      {createPortal(children, scene)}
      <mesh renderOrder={renderOrder} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthTest={false} depthWrite={false} />
      </mesh>
    </>
  );
}
