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
        {/* Six solid teeth joined to the body: loose dashes around a circle read as a
            sun, the same icon the theme toggle shows inside this popover. */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M10.2 4.8L10.4 1.6L13.6 1.6L13.8 4.8A7.4 7.4 0 0 1 17.3 6.8L20.2 5.4L21.8 8.2L19.1 10A7.4 7.4 0 0 1 19.1 14L21.8 15.8L20.2 18.6L17.3 17.2A7.4 7.4 0 0 1 13.8 19.2L13.6 22.4L10.4 22.4L10.2 19.2A7.4 7.4 0 0 1 6.7 17.2L3.8 18.6L2.2 15.8L4.9 14A7.4 7.4 0 0 1 4.9 10L2.2 8.2L3.8 5.4L6.7 6.8A7.4 7.4 0 0 1 10.2 4.8Z" />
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
