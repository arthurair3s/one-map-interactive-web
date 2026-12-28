import { NOISE_GLSL } from "./noise";

/**
 * How clouds with volume are drawn, whatever shape they fill: heaps of round puffs seen from
 * above, lit from the top left. A shader that uses it first says where there are clouds, with
 *
 *     float cover(vec2 home)   // 0 to 1: how much cloud belongs at this point of the map
 *
 * and then asks `heapAt` what's over a point. Whether a puff is there, and how big, is decided at its
 * own center, so a cloud is always whole: it never gets cut by the edge of what it covers.
 */
export const PUFFS_GLSL = /* glsl */ `
  ${NOISE_GLSL}

  float cover(vec2 home);

  /** One layer of puffs, at most one per cell. x: how high the cloud stands at this point, 0 where
   *  there's none; y: how much light it gets. */
  vec2 puffs(vec2 p, float size, float seed, float ragged, vec2 drift) {
    vec2 q = (p - drift) / size;
    vec2 cell = floor(q);
    vec2 best = vec2(0.0);

    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        vec2 id = cell + vec2(float(i), float(j));
        vec2 at = id + 0.5 + (vec2(hash(id + seed), hash(id + seed + 7.7)) - 0.5) * 0.8;
        // As big as it could get. Most of the nine cells don't reach this point, or not above what's already
        // there, and 'cover' is by far the dearest thing here: it's only asked about the ones that may.
        float most = mix(0.5, 0.92, hash(id + seed + 3.1));
        if (most <= best.x || length(q - at) >= min(1.1, most * (1.0 + ragged))) continue;
        float radius = most * cover(at * size + drift);
        if (radius < 0.06) continue;

        vec2 away = (q - at) / radius;
        // Never past what the neighboring cells look at, or it would be cut in a straight line.
        float inside = 1.0 - length(away) + min(ragged, 1.1 / radius - 1.0);
        if (inside <= 0.0) continue;
        float height = sqrt(min(1.0, inside * (2.0 - min(inside, 1.0)))) * radius;
        if (height > best.x) best = vec2(height, 0.5 - 0.5 * dot(away, vec2(0.5, 0.78)));
      }
    }
    return best;
  }

  /** Big puffs with small ones heaped on them. x: opacity, y: light, both from 0 to 1. */
  vec2 heapAt(vec2 p, float size, float ragged, vec2 drift) {
    vec2 big = puffs(p, size, 1.3, ragged, drift);
    vec2 small = puffs(p + size * 0.27, size * 0.515, 21.0, ragged, drift);
    small.x *= 0.72;
    float heap = smoothstep(-0.22, 0.22, small.x - big.x * 0.8);
    float height = max(small.x, big.x);
    float light = mix(big.y, mix(big.y, small.y, 0.6), heap);

    return vec2(smoothstep(0.02, 0.36, height), smoothstep(0.05, 0.85, light * 0.85 + height * 0.42 + ragged * 0.35));
  }
`;

/** The colors every cloud shares, soft ones included: it's the same weather everywhere. */
export const CLOUD_LIGHT = "#fbfdff";
export const CLOUD_SHADE = "#c3d8e7";
export const CLOUD_SHADOW = "#04305c";
