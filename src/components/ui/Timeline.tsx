"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { sagaIndexForArc, type TimelineSaga } from "@/lib/sagas";

export interface TimelineProps {
  sagas: TimelineSaga[];
  activeArcOrder: number;
  onChange: (globalOrder: number) => void;
}

/**
 * The journey timeline, stepping by saga. Selecting a saga jumps to its final arc
 * (`endGlobalOrder`) so filtering stays purely in memory (RN11) and `?arc=` links keep working.
 * Desktop (`sm` and up) keeps the bare scrubber; smaller screens use a compact pill with an
 * expandable saga picker.
 */
export function Timeline({ sagas, activeArcOrder, onChange }: TimelineProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onMouseDown = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        close();
      }
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [isOpen, close]);

  if (sagas.length === 0) return null;

  const activeIndex = Math.max(0, sagaIndexForArc(sagas, activeArcOrder));
  const lastIndex = Math.max(1, sagas.length - 1);
  const scrubberProgress = (activeIndex / lastIndex) * 100;
  const pillProgress = ((activeIndex + 1) / sagas.length) * 100;
  const activeSaga = sagas[activeIndex];

  const selectSaga = (index: number) => {
    const target = sagas[Math.max(0, Math.min(sagas.length - 1, index))];
    if (target) onChange(target.endGlobalOrder);
  };

  return (
    <>
      {/* Desktop: bare scrubber over sagas */}
      <div className="absolute bottom-6 left-1/2 hidden w-[calc(100%-3rem)] max-w-2xl -translate-x-1/2 rounded-lg border border-chrome-border bg-chrome px-5 py-3 shadow-float backdrop-blur-md sm:block">
        {/* group: the saga-name tooltip below only shows on hover/focus of this track,
            not always — keeping the panel compact. */}
        <div className="group relative h-5">
          <div className="absolute inset-x-0 top-[9px] h-0.5 rounded-full bg-border" />
          <div
            className="absolute top-[9px] h-0.5 rounded-full bg-primary-300 transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ width: `${scrubberProgress}%` }}
          />

          {sagas.map((saga, index) => (
            <span
              key={saga.id}
              aria-hidden="true"
              data-done={index <= activeIndex || undefined}
              className="absolute top-1.5 size-2 -translate-x-1/2 rounded-full border-2 border-border bg-surface transition-colors duration-200 data-done:border-primary-500 data-done:bg-primary-500"
              style={{ left: `${(index / lastIndex) * 100}%` }}
            />
          ))}

          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 size-[18px] -translate-x-1/2 rounded-full border-2 border-surface bg-primary-500 shadow-float transition-[left] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ left: `${scrubberProgress}%` }}
          />

          {/* Tooltip, not a permanent label — aria-hidden since the input's
              aria-valuetext below already gives screen readers the current saga name;
              this is purely a hover/focus visual. group-focus-within (not just
              group-hover) so it's reachable by keyboard too. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-8 -translate-x-1/2 rounded-sm border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-text opacity-0 shadow-float transition-[left,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:opacity-100 group-focus-within:opacity-100"
            style={{ left: `${scrubberProgress}%` }}
          >
            {activeSaga.name}
          </span>

          {/* The real control. Visually bare — the styled track above is what you see. */}
          <input
            type="range"
            min={0}
            max={sagas.length - 1}
            step={1}
            value={activeIndex}
            onChange={(event) => selectSaga(Number(event.target.value))}
            aria-label={t.map.journey}
            aria-valuetext={activeSaga.name}
            className="absolute inset-x-0 top-0 h-5 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-transparent"
          />
        </div>
      </div>

      {/* Mobile / small screens: compact player pill + expandable saga picker */}
      <div
        ref={pickerRef}
        className="absolute bottom-4 left-1/2 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 sm:hidden"
      >
        {isOpen && (
          <div className="scroll-chrome absolute inset-x-0 bottom-full z-10 mb-2 max-h-[min(18rem,45dvh)] touch-pan-y overflow-y-auto overscroll-contain rounded-lg border border-chrome-border bg-chrome p-1 shadow-float backdrop-blur-md">
            <div id={listId} role="listbox" aria-label={t.map.sagas} className="flex flex-col gap-0.5">
              {sagas.map((saga, index) => {
                const isCurrent = index === activeIndex;
                return (
                  <button
                    key={saga.id}
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    onClick={() => {
                      selectSaga(index);
                      close();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-[13px] transition-colors duration-[120ms] hover:bg-ground aria-selected:bg-primary-100 aria-selected:font-semibold aria-selected:text-text ${
                      index <= activeIndex ? "text-text" : "text-text-soft"
                    }`}
                  >
                    <span className="truncate">
                      <span className="mr-1.5 text-text-mute tabular-nums">{index + 1}.</span>
                      {saga.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="relative flex items-center gap-1 overflow-hidden rounded-full border border-chrome-border bg-chrome px-1.5 py-1 shadow-float backdrop-blur-md">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => selectSaga(activeIndex - 1)}
            aria-label={t.map.previousSaga}
            title={t.map.previousSaga}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-[120ms] hover:bg-ground disabled:opacity-40"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={listId}
            className="min-w-0 flex-1 rounded-full px-2 py-1 text-center transition-colors duration-[120ms] hover:bg-ground"
          >
            <span className="block text-[11px] leading-tight text-text-mute tabular-nums">
              {t.map.saga} · {activeIndex + 1}/{sagas.length}
            </span>
            <span className="block truncate text-[13px] leading-tight font-semibold text-text">
              {activeSaga.name}
            </span>
          </button>

          <button
            type="button"
            disabled={activeIndex === sagas.length - 1}
            onClick={() => selectSaga(activeIndex + 1)}
            aria-label={t.map.nextSaga}
            title={t.map.nextSaga}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-[120ms] hover:bg-ground disabled:opacity-40"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-border">
            <div
              className="h-full bg-primary-500 transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ width: `${pillProgress}%` }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
