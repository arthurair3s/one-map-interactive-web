"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seaTime } from "./sea/seaTime";

type Point = [number, number, number];

interface Cloud {
  /** Sprite width, in world units; it's half as tall. */
  width: number;
  /** Where it is at a moment in seconds. */
  at: (time: number) => Point;
}

/** A soft heap of puffs, drawn once per group of clouds. */
function drawCloud() {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [256, 128];
  const context = canvas.getContext("2d");
  if (context) {
    for (const [x, y, r] of [[70, 78, 40], [112, 60, 50], [158, 66, 46], [196, 82, 34], [128, 86, 38], [44, 90, 24]]) {
      const puff = context.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, "rgba(255,255,255,0.85)");
      puff.addColorStop(0.55, "rgba(250,252,254,0.5)");
      puff.addColorStop(1, "rgba(245,249,252,0)");
      context.fillStyle = puff;
      context.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Uneven, but always the same for the same cloud, from 0 to 1. */
const odd = (i: number, n: number) => Math.abs((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1);

function Clouds({ clouds }: { clouds: Cloud[] }) {
  const group = useRef<THREE.Group>(null);
  const texture = useMemo(() => drawCloud(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(() => {
    group.current?.children.forEach((child, i) => {
      child.position.set(...clouds[i].at(seaTime.value));
    });
  });

  return (
    <group ref={group}>
      {clouds.map(({ width }, i) => (
        <sprite key={i} scale={[width, width / 2, 1]} raycast={() => null}>
          <spriteMaterial map={texture} transparent depthWrite={false} opacity={0.9} />
        </sprite>
      ))}
    </group>
  );
}

export interface CloudRingProps {
  /** The mountain's axis, at the height where the clouds gather. */
  center: Point;
  radius: number;
  count?: number;
  size?: number;
}

/** Clouds slowly circling a peak: what says that a mountain is taller than the weather. */
export function CloudRing({ center: [x, y, z], radius, count = 9, size = 200 }: CloudRingProps) {
  const clouds = useMemo(
    () =>
      Array.from({ length: count }, (_, i): Cloud => {
        const start = ((i + odd(i, 1) * 0.5) / count) * Math.PI * 2;
        const away = radius * (0.85 + odd(i, 2) * 0.45);
        const lift = (odd(i, 3) - 0.5) * radius * 0.35;

        return {
          width: size * (0.6 + odd(i, 4) * 0.4),
          at: (time) => {
            const angle = start + time * 0.022;
            return [x + Math.cos(angle) * away, y + lift, z + Math.sin(angle) * away];
          },
        };
      }),
    [x, y, z, radius, count, size],
  );

  return <Clouds clouds={clouds} />;
}
