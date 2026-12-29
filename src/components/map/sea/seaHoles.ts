/** A hole in the sea: its middle, and how far it reaches east-west and north-south. */
export interface SeaHole {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Where there's no sea. The island hanging in there brings the walls of falling water in its own model;
 * the site only has to leave the water out. Numbers from the "hole" of exports.json (docs repo), checked by
 * `3d/pipeline.py verify`.
 */
export const SEA_HOLES: SeaHole[] = [
  // Enies Lobby
  { x: 6150, z: 2540, width: 173.47, depth: 146.3 },
];

/** For the shaders of whatever lies flat on the water: `overHole(vWorld)` says there's none there. Next to free: a sheet of
 *  water with the holes cut out in the mesh takes just as long to draw. */
export const SEA_HOLES_GLSL = /* glsl */ `
  bool overHole(vec2 p) {
    return ${SEA_HOLES.map(({ x, z, width, depth }) => {
      const [cx, cz, a, b] = [x, z, width, depth].map((n) => n.toFixed(2));
      return `length((p - vec2(${cx}, ${cz})) / vec2(${a}, ${b})) < 1.0`;
    }).join(" || ") || "false"};
  }
`;
