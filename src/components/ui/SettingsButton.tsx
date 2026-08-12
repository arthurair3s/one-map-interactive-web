"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { LocaleSwitch } from "./LocaleSwitch";
import { ThemeToggle } from "./ThemeToggle";

/** Gear button opening a small popover with LocaleSwitch + ThemeToggle — the user's
 *  explicit call to keep the map minimal by default: language/theme used to sit always
 *  visible in MapHeader, now tucked behind one icon like everything else non-essential. */
export function SettingsButton() {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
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

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t.settings.label}
        title={t.settings.label}
        aria-expanded={isOpen}
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-text-mute transition-colors duration-[120ms] hover:text-text"
      >
        {/* Two circles read as a simple gear (toothed ring + hub) — same hand-drawn,
            primitives-only style as every other icon here, not a copied gear glyph. */}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="8" strokeDasharray="2.2 3.4" />
        </svg>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={t.settings.label}
          className="absolute top-full right-0 z-10 mt-2 flex flex-col gap-2 rounded-lg border border-chrome-border bg-chrome p-2.5 shadow-float backdrop-blur-md"
        >
          <LocaleSwitch />
          <ThemeToggle />
        </div>
      )}
    </div>
  );
}
