"use client";

import { useEffect, useState } from "react";
import { useWave1Settled } from "@/components/map/modelLoading";
import { useI18n } from "@/i18n/I18nProvider";

/** In milliseconds. With the models already in the cache it'd only blink. */
const SHOW_AFTER = 600;
/** Whatever is still missing by then, the map can be used without it. */
const GIVE_UP_AFTER = 15_000;

/** Says that islands are still on their way, until the ones the reader knows are on the map (modelLoading.ts). */
export function MapLoading() {
  const { t } = useI18n();
  const settled = useWave1Settled();
  const [due, setDue] = useState(false);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (settled) return;
    const show = setTimeout(() => setDue(true), SHOW_AFTER);
    const giveUp = setTimeout(() => setDue(false), GIVE_UP_AFTER);
    return () => {
      clearTimeout(show);
      clearTimeout(giveUp);
    };
  }, [settled]);

  useEffect(() => {
    if (!settled) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setDrawn(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [settled]);

  return (
    // Always there, even empty: screen readers only announce what changes inside a region they already know.
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center sm:bottom-24">
      {due && !(settled && drawn) && (
        <p className="flex items-center gap-2 rounded-full border border-chrome-border bg-chrome px-3.5 py-1.5 text-[13px] text-text-soft shadow-float backdrop-blur-md">
          <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-primary-500 motion-reduce:animate-none" />
          {t.map.loadingIslands}
        </p>
      )}
    </div>
  );
}
