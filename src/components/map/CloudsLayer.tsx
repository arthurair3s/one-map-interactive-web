"use client";

import { useMemo } from "react";

// Organic blob shapes, not a plain circle/ellipse — a handful of hand-picked variants is
// enough for "formatos diferentes" without reaching for fully randomized 8-value
// border-radius strings.
const SHAPES = [
  "58% 42% 60% 40% / 55% 60% 40% 45%",
  "42% 58% 45% 55% / 60% 45% 55% 40%",
  "65% 35% 50% 50% / 45% 55% 45% 55%",
  "48% 52% 62% 38% / 50% 40% 60% 50%",
];

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function envMultiplier(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// Tuning knobs, not hardcoded — the "right" intensity/speed turned out to depend on the
// viewer's own screen/monitor/theme in a way a single hardcoded value couldn't nail
// blind. 1 = the shipped default range below; e.g. NEXT_PUBLIC_CLOUDS_OPACITY=3 triples
// peak alpha, NEXT_PUBLIC_CLOUDS_SPEED=2 halves the crossing duration (2x as fast).
// NEXT_PUBLIC_*, so a Docker rebuild (build ARG, not a runtime env) is needed to see a
// change — see docker-compose.yml.
const OPACITY_MULTIPLIER = envMultiplier(process.env.NEXT_PUBLIC_CLOUDS_OPACITY, 1);
const SPEED_MULTIPLIER = envMultiplier(process.env.NEXT_PUBLIC_CLOUDS_SPEED, 1);

interface Cloud {
  top: number;
  width: number;
  height: number;
  shape: string;
  peakAlpha: number;
  blur: number;
  duration: number;
  delay: number;
}

// Not a "sky band" — this is a top-down/isometric view of the whole map, so a cloud reads
// as haze drifting over the entire scene, scattered across the full height.
//
// Tuned up once already: the first pass (peakAlpha 0.05-0.14, width 200-380) was
// confirmed working (DOM present, animating, no errors) but read as "nothing happening"
// in an actual glance at the map — too faint/slow to register as motion at all. Bumped
// alpha and size, and shortened the duration range, while staying well short of anything
// that would read as an opaque overcast layer.
function generateClouds(count: number): Cloud[] {
  return Array.from({ length: count }, () => {
    const width = randomBetween(260, 460);
    const duration = randomBetween(55, 110) / SPEED_MULTIPLIER;

    return {
      top: randomBetween(0, 92),
      width,
      height: width * randomBetween(0.32, 0.5),
      shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
      peakAlpha: Math.min(1, randomBetween(0.14, 0.3) * OPACITY_MULTIPLIER),
      blur: randomBetween(20, 38),
      duration,
      // Negative delay starts the animation already mid-flight — clouds are scattered
      // across the screen from the very first paint, instead of all bunched at the left
      // edge and marching across together the first time.
      delay: -randomBetween(0, duration),
    };
  });
}

const CLOUD_COUNT = 6;

/**
 * Ambient clouds drifting over the map (design-system.md §3.8) — the user's explicit call
 * for a bit of extra motion, "bem simples", not a volumetric/procedural 3D effect. Lives
 * entirely outside the R3F Canvas: plain DOM divs animated with `transform`/`opacity`
 * only, so it costs nothing on the render pipeline that's already drawing the ocean,
 * islands, and labels (and a second Canvas whenever an island modal is open) — the
 * concern that started this conversation. `pointer-events-none` means nothing here can
 * ever block a click, by construction, not by careful z-index bookkeeping; placement in
 * MapCanvas.tsx (right after </Canvas>, before the UI chrome) is what puts this layer
 * between the map and the buttons/timeline, since none of that chrome sets a z-index —
 * plain DOM paint order already does the job.
 */
export function CloudsLayer() {
  const clouds = useMemo(() => generateClouds(CLOUD_COUNT), []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {clouds.map((cloud, index) => (
        <div
          key={index}
          className="absolute"
          style={{
            top: `${cloud.top}%`,
            left: 0,
            width: `${cloud.width}px`,
            height: `${cloud.height}px`,
            borderRadius: cloud.shape,
            background: `radial-gradient(ellipse at center, rgba(255,255,255,${cloud.peakAlpha}) 0%, rgba(255,255,255,0) 72%)`,
            filter: `blur(${cloud.blur}px)`,
            animationName: "cloud-drift",
            animationTimingFunction: "linear",
            animationIterationCount: "infinite",
            animationDuration: `${cloud.duration}s`,
            animationDelay: `${cloud.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
