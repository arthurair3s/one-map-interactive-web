/** Small controlled search input — same icon/visual language as MapHeader's search field,
 *  without the locale/theme controls that come bundled with it there (those belong to the
 *  map chrome, not a modal body). Reused by IslandCharactersView and CharacterDetailsView
 *  to filter their Carousel's items. */
export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  return (
    <label className="flex h-8 items-center gap-2 rounded-md border border-border bg-surface px-2.5">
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
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-text-mute"
      />
    </label>
  );
}
