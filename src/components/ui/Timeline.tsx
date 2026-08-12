"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { WikiArc } from "@/types/wiki";

export interface TimelineProps {
  arcs: WikiArc[];
  activeArcOrder: number;
  onChange: (globalOrder: number) => void;
}

/**
 * The journey scrubber. Dragging it filters islands in memory — there is no
 * network request per movement, which is the whole point of RN11.
 */
export function Timeline({ arcs, activeArcOrder, onChange }: TimelineProps) {
  const { t } = useI18n();

  if (arcs.length === 0) return null;

  const activeIndex = Math.max(
    0,
    arcs.findIndex((arc) => arc.globalOrder === activeArcOrder),
  );
  const lastIndex = Math.max(1, arcs.length - 1);
  const progress = (activeIndex / lastIndex) * 100;
  const activeArc = arcs[activeIndex];

  return (
    <div className="absolute bottom-4 left-1/2 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-lg border border-chrome-border bg-chrome px-5 py-3 shadow-float backdrop-blur-md sm:bottom-6">
      {/* group: the arc-name tooltip below only shows on hover/focus of this track,
          not always — the "JOURNEY" label above it is gone too, this panel is meant to
          read as a bare scrubber now, not a labelled section. */}
      <div className="group relative h-5">
        <div className="absolute inset-x-0 top-[9px] h-0.5 rounded-full bg-border" />
        <div
          className="absolute top-[9px] h-0.5 rounded-full bg-primary-300 transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${progress}%` }}
        />

        {arcs.map((arc, index) => (
          <span
            key={arc.id}
            aria-hidden="true"
            data-done={index <= activeIndex || undefined}
            className="absolute top-1.5 size-2 -translate-x-1/2 rounded-full border-2 border-border bg-surface transition-colors duration-200 data-done:border-primary-500 data-done:bg-primary-500"
            style={{ left: `${(index / lastIndex) * 100}%` }}
          />
        ))}

        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 size-[18px] -translate-x-1/2 rounded-full border-2 border-surface bg-primary-500 shadow-float transition-[left] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ left: `${progress}%` }}
        />

        {/* Tooltip, not a permanent label — aria-hidden since the input's
            aria-valuetext below already gives screen readers the current arc name;
            this is purely a hover/focus visual. group-focus-within (not just
            group-hover) so it's reachable by keyboard and by tapping on touch, where
            there's no hover at all. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-8 -translate-x-1/2 rounded-sm border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-text opacity-0 shadow-float transition-[left,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:opacity-100 group-focus-within:opacity-100"
          style={{ left: `${progress}%` }}
        >
          {activeArc.name}
        </span>

        {/* The real control. Visually bare — the styled track above is what you see. */}
        <input
          type="range"
          min={0}
          max={lastIndex}
          step={1}
          value={activeIndex}
          onChange={(event) => onChange(arcs[Number(event.target.value)].globalOrder)}
          aria-label={t.map.journey}
          aria-valuetext={activeArc.name}
          className="absolute inset-x-0 top-0 h-5 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-transparent"
        />
      </div>
    </div>
  );
}
