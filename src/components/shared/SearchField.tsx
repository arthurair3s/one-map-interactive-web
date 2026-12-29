import { forwardRef, type ComponentProps } from "react";

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

/** Small controlled search input — same icon/visual language as MapHeader's search field.
 *  Reused directly by CollapsibleSearchField (the icon-collapsed variant used everywhere
 *  now — map, character list, version list) and available on its own wherever a search
 *  field shouldn't collapse. Forwards the ref to the `<input>` so a caller (like
 *  CollapsibleSearchField) can focus it the moment it becomes visible. */
export const SearchField = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (value: string) => void; placeholder: string; ariaLabel: string; inputProps?: ComponentProps<"input"> }
>(function SearchField({ value, onChange, placeholder, ariaLabel, inputProps }, ref) {
  return (
    <label className="flex h-8 items-center gap-2 rounded-md border border-border bg-surface px-2.5">
      <SearchIcon className="shrink-0 text-text-mute" />
      <input
        {...inputProps}
        ref={ref}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-text-mute"
      />
    </label>
  );
});
