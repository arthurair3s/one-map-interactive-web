"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SearchField, SearchIcon } from "@/components/shared/SearchField";

/** Icon-only by default — click reveals the SearchField, autofocused. Used everywhere a
 *  search box exists now (map, character list, version list): the user's explicit call
 *  to keep every screen minimal by default, search tucked away until asked for.
 *
 *  Closing behaviour is a judgment call, not something asked for explicitly: clicking the
 *  icon again or clicking outside collapses the field but *keeps* whatever was typed (the
 *  filter stays applied — collapsing is a visual choice, not "forget what I searched").
 *  `Esc` collapses *and* clears, matching the "cancel" meaning Esc already has everywhere
 *  else in this app (closing a modal, for instance) — and stops there: the modal around it
 *  only closes on the next one. */
export function CollapsibleSearchField({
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
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const collapse = useCallback(() => setIsOpen(false), []);
  const collapseAndClear = useCallback(() => {
    setIsOpen(false);
    onChange("");
  }, [onChange]);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      collapseAndClear();
    };
    const onMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        collapse();
      }
    };

    // On the way down (capture), or the modal, listening since before this opened, would hear it first.
    window.addEventListener("keydown", onKey, { capture: true });
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [isOpen, collapse, collapseAndClear]);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={ariaLabel}
        title={ariaLabel}
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-text-mute transition-colors duration-[120ms] hover:text-text"
      >
        <SearchIcon />
      </button>
    );
  }

  return (
    <div ref={wrapperRef} className="w-full max-w-[220px]">
      <SearchField ref={inputRef} value={value} onChange={onChange} placeholder={placeholder} ariaLabel={ariaLabel} />
    </div>
  );
}
