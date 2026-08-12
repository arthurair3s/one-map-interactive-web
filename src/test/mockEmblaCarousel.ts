import { useEffect, useRef } from "react";
import { vi } from "vitest";

/**
 * Test double for embla-carousel-react, used via `vi.mock("embla-carousel-react", () =>
 * import("@/test/mockEmblaCarousel"))` in any test that renders Carousel.tsx.
 *
 * jsdom does no real layout — every element measures 0 width unless faked, and Embla's
 * actual scroll-snap math needs per-slide *positions* (offsetLeft differences between
 * consecutive slides), not just widths. Faking that faithfully means reimplementing a
 * flex layout engine; not worth it here. This fake tracks a plain index instead and fires
 * the same "select" event Carousel.tsx subscribes to — enough to exercise real usage
 * (prev/next/scrollTo, wrap-around at the ends, initial focus) without depending on
 * Embla's internals. `slideNodes` stays empty on purpose: applyDepthEffect (Carousel.tsx)
 * bails out early when it's empty, so this fake never touches the geometry APIs it'd
 * otherwise need to fake too — the depth effect itself is a visual concern, verified
 * manually, not through this fake.
 *
 * Loops, matching the real Carousel's loop:true: prev at index 0 wraps to the last item,
 * next at the last item wraps to 0 — canScrollPrev/canScrollNext stay true with 2+ items.
 */

let index = 0;
let maxIndex = 0;
const selectListeners = new Set<() => void>();

function notify() {
  selectListeners.forEach((cb) => cb());
}

const api = {
  scrollProgress: () => 0,
  scrollSnapList: () => [] as number[],
  slideNodes: () => [] as HTMLElement[],
  selectedScrollSnap: () => index,
  canScrollPrev: () => maxIndex > 0,
  canScrollNext: () => maxIndex > 0,
  scrollPrev: () => {
    if (maxIndex === 0) return;
    index = index === 0 ? maxIndex : index - 1;
    notify();
  },
  scrollNext: () => {
    if (maxIndex === 0) return;
    index = index === maxIndex ? 0 : index + 1;
    notify();
  },
  scrollTo: (target: number) => {
    index = Math.max(0, Math.min(target, maxIndex));
    notify();
  },
  // Real Embla re-measures the DOM here to pick up a changed slide count; this fake has
  // no DOM, so it just clamps — Carousel.tsx always calls scrollTo(0, true) right after
  // reInit() when its item list changes, which both re-clamps and notifies for real.
  reInit: () => {
    index = Math.min(index, maxIndex);
  },
  on: (event: string, cb: () => void) => {
    if (event === "select") selectListeners.add(cb);
    return api;
  },
  off: (event: string, cb: () => void) => {
    if (event === "select") selectListeners.delete(cb);
    return api;
  },
};

export default function useEmblaCarousel(options?: { startIndex?: number }) {
  // The real hook initializes once and persists across re-renders of the same component
  // instance — Carousel.tsx calls this on every render (hooks always do), so without this
  // guard every re-render (e.g. right after scrollPrev's own setState) would reset index
  // straight back to startIndex, undoing the very change that triggered the re-render.
  // Runs inside an effect (not during render — this project's hooks lint forbids mutating
  // refs/module state during render) that fires before Carousel's own effect reads
  // selectedScrollSnap(), since this hook is called earlier in Carousel's render body.
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    index = options?.startIndex ?? 0;
    selectListeners.clear();
  }, [options?.startIndex]);

  return [vi.fn(), api] as const;
}

/** Embla infers slide count from DOM children, not from options — this fake has no DOM
 *  to inspect, so tests set the count explicitly (call before render, e.g. in beforeEach). */
export function __setEmblaSlideCount(count: number) {
  maxIndex = Math.max(0, count - 1);
}
