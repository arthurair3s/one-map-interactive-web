"use client";

import { MapSearch, type Place } from "./MapSearch";
import { SettingsButton } from "./SettingsButton";

export interface MapHeaderProps {
  /** Where the search can go. */
  places: Place[];
  search: string;
  onSearchChange: (value: string) => void;
}

/** Just two icons now, top-right — the user's explicit call for the map to read as
 *  minimal by default: island search collapses to a magnifying glass, and language/theme
 *  (previously always-visible LocaleSwitch + ThemeToggle here) moved into SettingsButton's
 *  popover. ZoomControls and Timeline are unaffected — they never lived in this bar. */
export function MapHeader({ places, search, onSearchChange }: MapHeaderProps) {
  return (
    <div className="absolute top-4 right-4 flex items-start gap-2 sm:top-6 sm:right-6">
      <MapSearch places={places} query={search} onQueryChange={onSearchChange} />
      <SettingsButton />
    </div>
  );
}
