"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { LocaleSwitch } from "./LocaleSwitch";
import { ThemeToggle } from "./ThemeToggle";

export interface MapHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
}

export function MapHeader({ search, onSearchChange }: MapHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="absolute top-4 left-1/2 flex w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 items-center gap-2 rounded-lg border border-chrome-border bg-chrome p-2.5 shadow-float backdrop-blur-md sm:top-6">
      <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-2.5">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="shrink-0 text-text-mute"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t.map.searchPlaceholder}
          aria-label={t.map.searchPlaceholder}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-text-mute"
        />
      </label>

      <LocaleSwitch />
      <ThemeToggle />
    </header>
  );
}
