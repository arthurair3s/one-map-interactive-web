"use client";

/** Flat ocean plane. Sits just below y=0 so island bases can overlap it without z-fighting. */
export function Ocean() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
      <planeGeometry args={[8000, 8000]} />
      <meshBasicMaterial color="#1e63a3" />
    </mesh>
  );
}
