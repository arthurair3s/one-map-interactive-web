"use client";

import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { useI18n } from "@/i18n/I18nProvider";
import { SettingsButton } from "./SettingsButton";

export interface MapHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
}

/** Just two icons now, top-right — the user's explicit call for the map to read as
 *  minimal by default: island search collapses to a magnifying glass, and language/theme
 *  (previously always-visible LocaleSwitch + ThemeToggle here) moved into SettingsButton's
 *  popover. ZoomControls and Timeline are unaffected — they never lived in this bar. */
export function MapHeader({ search, onSearchChange }: MapHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="absolute top-4 right-4 flex items-start gap-2 sm:top-6 sm:right-6">
      <CollapsibleSearchField
        value={search}
        onChange={onSearchChange}
        placeholder={t.map.searchPlaceholder}
        ariaLabel={t.map.searchPlaceholder}
      />
      <SettingsButton />
    </div>
  );
}
