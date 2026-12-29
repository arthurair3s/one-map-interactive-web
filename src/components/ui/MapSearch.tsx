"use client";

import { useEffect, useId, useState } from "react";
import { splitName } from "@/components/map/labelPlacement";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { useI18n } from "@/i18n/I18nProvider";
import { findByName } from "@/lib/search";

/** Somewhere the search can take the reader. */
export interface Place {
  id: string;
  name: string;
  /** Takes the camera there, as a click on the map does. */
  goTo: () => void;
  /** Opens its page. A land has none. */
  open?: () => void;
}

/**
 * The search of the map: a list of places under the field, by name, to go straight to one. It's also the way
 * to them without a mouse, since the map itself is a drawing.
 *
 * Same two steps as on the map: the first choice goes there, the second opens the page. By keyboard the field
 * stays, offering that second step, so Enter twice does it. By touch or mouse it gets out of the way, because
 * the island is right there to be clicked.
 *
 * `places` are only those the reader knows: a list of the others would tell what's ahead.
 */
export function MapSearch({ places, query, onQueryChange }: {
  places: Place[];
  /** What was typed. It also picks which names show on the map. */
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const { t } = useI18n();
  const listId = useId();
  const [reachedId, setReachedId] = useState<string | null>(null);
  const [marked, setMarked] = useState<number | null>(null);
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    if (marked !== null) document.getElementById(`${listId}-${marked}`)?.scrollIntoView?.({ block: "nearest" });
  }, [listId, marked]);

  const reached = places.find(({ id }) => id === reachedId);
  const type = (text: string) => {
    setReachedId(null);
    setMarked(null);
    onQueryChange(text);
  };

  return (
    <CollapsibleSearchField
      value={reached ? splitName(reached.name)[0] : query}
      onChange={type}
      placeholder={t.map.searchPlaceholder}
      ariaLabel={t.map.searchPlaceholder}
      results={(collapse) => {
        const leave = () => {
          collapse();
          type("");
        };
        const goTo = ({ id, goTo }: Place, byKeyboard: boolean) => {
          goTo();
          if (!byKeyboard) return leave();
          type("");
          setReachedId(id);
        };
        const open = ({ open }: Place) => {
          leave();
          open?.();
        };

        const options = reached
          ? reached.open ? [{ name: `${t.map.open} ${splitName(reached.name)[0]}`, choose: () => open(reached) }] : []
          : findByName(places, query).map((place) => ({ name: place.name, choose: (byKeyboard: boolean) => goTo(place, byKeyboard) }));
        // Something typed is a question, and Enter takes its best answer. With nothing typed there's no
        // best one: the arrows have to say which.
        const current = marked ?? (reached || query.trim() ? 0 : -1);

        const onKeyDown = (event: React.KeyboardEvent) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
          if (step && options.length > 0) {
            event.preventDefault();
            setMarked(current < 0 && step < 0 ? options.length - 1 : (current + step + options.length) % options.length);
          } else if (event.key === "Enter") {
            // Closing the search moves the focus to its icon, and this same Enter would press it.
            event.preventDefault();
            // On a phone, Enter is a key of a keyboard that covers half the map: there it's as good as a tap.
            options[current]?.choose(!window.matchMedia("(pointer: coarse)").matches);
          }
        };

        return {
          inputProps: {
            role: "combobox",
            "aria-expanded": options.length > 0,
            "aria-controls": listId,
            "aria-autocomplete": "list",
            "aria-activedescendant": options[current] && optionId(current),
            autoComplete: "off",
            onKeyDown,
          },
          list: (options.length > 0 || !reached) && (
            <div className="scroll-chrome absolute inset-x-0 top-full z-10 mt-2 max-h-[min(20rem,45dvh)] touch-pan-y overflow-y-auto overscroll-contain rounded-lg border border-chrome-border bg-chrome p-1 shadow-float backdrop-blur-md">
              {options.length === 0 && <p role="status" className="px-2.5 py-1.5 text-[13px] text-text-soft">{t.map.noPlaces}</p>}
              <ul id={listId} role="listbox" aria-label={t.map.places}>
                {options.map(({ name, choose }, index) => {
                  const [first, original] = splitName(name);

                  return (
                    <li
                      key={name}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === current}
                      onClick={() => choose(false)}
                      className="cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] text-text hover:bg-ground aria-selected:bg-primary-100"
                    >
                      {first}
                      {original && <span className="block text-[11px] text-text-soft">{original}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ),
        };
      }}
    />
  );
}
