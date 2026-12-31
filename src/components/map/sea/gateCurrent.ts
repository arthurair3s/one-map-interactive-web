import * as THREE from "three";

/** A current that runs from gate to gate, always the same way round, and winds into the middle. World units. */
export interface GateCurrent {
  middle: readonly [number, number];
  /** The three corners, in the order the water goes by them. */
  gates: readonly (readonly [number, number])[];
  /** The loose whirls outside, next to its sides: x, z and radius. */
  eddies: readonly (readonly [number, number, number])[];
}

/** How far past the gates' own line the water reaches: the soft corners would stop short of them. */
const PAST_GATES = 1.1;

/** One per side, for the shader: which way is out (x, y), and one over how far from the middle the water ends there (z). */
export function sidesOf({ middle: [x, z], gates }: Pick<GateCurrent, "middle" | "gates">) {
  return gates.map(([ax, az], i) => {
    const [bx, bz] = gates[(i + 1) % gates.length];
    const out = new THREE.Vector2(bz - az, ax - bx).normalize();
    const far = out.dot(new THREE.Vector2(ax - x, az - z));

    return new THREE.Vector3(out.x * Math.sign(far), out.y * Math.sign(far), 1 / (Math.abs(far) * PAST_GATES));
  });
}
