"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { hazeRange } from "./haze";

/** The haze over the far end of the view. It goes by where the camera is, frame by frame, not by
 *  where it's heading: coming down from afar, the haze of the arrival would white out the map. */
export function HorizonHaze() {
  const fog = useRef<THREE.Fog>(null);

  useFrame(({ camera }) => {
    if (fog.current) Object.assign(fog.current, hazeRange(camera.position.y));
  });

  return <fog ref={fog} attach="fog" args={["#8ec8e0"]} />;
}
