"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionary";

// How aggressively neighbours shrink/fade as they move away from the centre, per card
// width of distance — not copied from anywhere, tuned by eye. Bigger DEPTH_FACTOR_BASE =
// faster falloff (fewer slides visibly "deep"); MIN_* floors keep far slides from
// disappearing entirely, since they're still real click targets (see onClickCapture below).
const DEPTH_FACTOR_BASE = 0.1;
const MIN_SCALE = 0.85;
const MIN_OPACITY = 0.45;

/** Sideways movement, in px, from which a press is a drag and not a click. Same as Embla's own
 *  dragThreshold: past it, Embla throws away the click that comes with letting go. */
const DRAG_THRESHOLD = 10;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Mutates DOM nodes directly instead of going through React state — this runs on every
 *  Embla "scroll" tick (i.e. every animation frame while dragging), and re-rendering the
 *  whole list at that rate would fight the fluid feel this exists to deliver.
 *
 *  Measures real screen position (getBoundingClientRect) instead of Embla's scrollProgress/
 *  scrollSnapList: with loop:true, a slide's progress-space position doesn't reflect where
 *  it actually renders once it wraps around (Embla repositions looped clones in place, but
 *  the naive `abs(snapPoint - progress)` distance doesn't know that) — reading actual
 *  geometry sidesteps that entirely, correct in loop and non-loop alike, no dependency on
 *  Embla's internal loop-point bookkeeping.
 *
 *  Styles slideNode.firstElementChild, not the slide node itself: under loop:true, Embla
 *  writes its own `transform: translate3d(...)` directly onto slide nodes near a loop
 *  point, to reposition them for the wrap illusion (SlideLooper, embla-carousel's own
 *  source) — overwriting that with `scale(...)` here would fight it and misplace whichever
 *  slide is currently wrapping. The measurement still reads the slide node (its real,
 *  Embla-positioned geometry); only the *styling* moves one level down, onto a child this
 *  component owns exclusively. */
function applyDepthEffect(emblaApi: NonNullable<ReturnType<typeof useEmblaCarousel>[1]>) {
  const nodes = emblaApi.slideNodes();
  if (nodes.length === 0) return;

  const viewportRect = emblaApi.rootNode().getBoundingClientRect();
  const viewportCenter = viewportRect.left + viewportRect.width / 2;
  const cardWidth = nodes[0].getBoundingClientRect().width || 1;

  nodes.forEach((node) => {
    const inner = node.firstElementChild as HTMLElement | null;
    if (!inner) return;

    const rect = node.getBoundingClientRect();
    const nodeCenter = rect.left + rect.width / 2;
    const distanceInCards = Math.abs(nodeCenter - viewportCenter) / cardWidth;
    const tween = clamp(1 - distanceInCards * DEPTH_FACTOR_BASE, 0, 1);
    inner.style.transform = `scale(${clamp(tween, MIN_SCALE, 1)})`;
    inner.style.opacity = String(clamp(tween, MIN_OPACITY, 1));
  });
}

interface CarouselProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  /** isFocused: whether this item currently sits at the centre snap point. */
  renderItem: (item: T, isFocused: boolean) => React.ReactNode;
  startIndex?: number;
  ariaLabel: string;
  t: Dictionary;
}

/** One card centred per view, a peek of its neighbours on each side, real drag/swipe with
 *  momentum (Embla) — used identically by the island's character list and a character's
 *  version list (design-system.md §3.3/§3.4), not styled after either screen specifically.
 *  Goes around both ways (user's explicit call) — prev/next never disable except with a
 *  single item, where there's nowhere to go either direction.
 *
 *  Embla can only loop when the cards overflow the view with one to spare; with fewer (three
 *  or less, at this card width) it quietly turns `loop` off. Two things keep those short lists
 *  working: `containScroll: false`, or it would merge every stop into one and the other cards
 *  could never be focused, and `step`, which wraps around by itself. */
export function Carousel<T>({ items, getKey, renderItem, startIndex = 0, ariaLabel, t }: CarouselProps<T>) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "center", containScroll: false, startIndex });
  const [selectedIndex, setSelectedIndex] = useState(startIndex);
  const pressedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    const onScroll = () => applyDepthEffect(emblaApi);

    onSelect();
    onScroll();

    emblaApi.on("select", onSelect);
    emblaApi.on("scroll", onScroll);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("reInit", onScroll);

    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("scroll", onScroll);
      emblaApi.off("reInit", onSelect);
      emblaApi.off("reInit", onScroll);
    };
  }, [emblaApi]);

  // Embla measures its slide DOM once on init — it doesn't notice on its own when `items`
  // changes length or composition (e.g. a search filter above this component removing
  // cards), so scroll range/snap points would go stale without an explicit reInit. Skips
  // the very first run (isFirstItemsChange) so this doesn't fight `startIndex` on mount —
  // it only resets to the first item on a *later* change to the list, a deliberate
  // simplification: it doesn't try to keep focus on the same item if it's still present
  // in the filtered result, always jumps to index 0 instead.
  const itemsKey = items.map(getKey).join("|");
  const isFirstItemsChange = useRef(true);
  useEffect(() => {
    if (!emblaApi) return;
    if (isFirstItemsChange.current) {
      isFirstItemsChange.current = false;
      return;
    }
    emblaApi.reInit();
    emblaApi.scrollTo(0, true);
  }, [itemsKey, emblaApi]);

  const canStep = items.length > 1;
  const last = items.length - 1;
  const step = useCallback(
    (direction: -1 | 1) => {
      if (!emblaApi) return;
      if (direction > 0) {
        if (emblaApi.canScrollNext()) emblaApi.scrollNext();
        else emblaApi.scrollTo(0);
      } else {
        if (emblaApi.canScrollPrev()) emblaApi.scrollPrev();
        else emblaApi.scrollTo(last);
      }
    },
    [emblaApi, last],
  );

  // Arrow keys, same spirit as Esc-closes-modal elsewhere in this app — a carousel is
  // navigable content, not just a drag surface. In a text field they move the cursor instead.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as Element).closest?.("input, textarea, select")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  return (
    <div role="region" aria-label={ariaLabel} className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={!canStep}
        aria-label={t.carousel.previous}
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-text-mute transition-colors duration-[120ms] hover:text-text disabled:pointer-events-none disabled:opacity-30"
      >
        <ChevronIcon direction="left" />
      </button>

      {/* The padding keeps the focused card's border and focus ring from being clipped. */}
      <div className="min-w-0 flex-1 overflow-hidden py-1" ref={emblaRef}>
        <div className="flex touch-pan-y">
          {items.map((item, index) => (
            <div
              key={getKey(item)}
              className="min-w-0 shrink-0 grow-0 basis-[48%] px-1.5"
              // Capture phase: runs before a Link inside renderItem gets its own click, so
              // preventDefault here actually stops Next's navigation (it checks
              // defaultPrevented before routing) — a not-yet-focused card gets scrolled
              // into focus first, the same "select before you commit" gesture the old
              // hand-rolled version carousel already had for its side cards.
              onPointerDownCapture={(event) => {
                pressedAt.current = event.clientX;
              }}
              onClickCapture={(event) => {
                // Letting go of a drag also clicks, on the card that was just dragged away.
                // Embla discards that click, but only after this handler has seen it: taken
                // for a real one, it would bring the old card straight back. (detail is 0 when
                // the click came from the keyboard.)
                const from = pressedAt.current;
                if (event.detail > 0 && from !== null && Math.abs(event.clientX - from) > DRAG_THRESHOLD) return;

                if (index !== selectedIndex) {
                  event.preventDefault();
                  emblaApi?.scrollTo(index);
                }
              }}
            >
              {/* The depth effect (applyDepthEffect) styles this element, never its
                  parent — the parent is where Embla itself writes a transform, for loop
                  repositioning. */}
              <div>{renderItem(item, index === selectedIndex)}</div>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => step(1)}
        disabled={!canStep}
        aria-label={t.carousel.next}
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-text-mute transition-colors duration-[120ms] hover:text-text disabled:pointer-events-none disabled:opacity-30"
      >
        <ChevronIcon direction="right" />
      </button>
    </div>
  );
}

// Hand-drawn, same as every other icon in this project (ZoomControls, ModalCloseButton) —
// no icon library dependency for two chevrons.
function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {direction === "left" ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  );
}
