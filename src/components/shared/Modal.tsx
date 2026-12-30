"use client";

import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import type { IslandInStory } from "@/hooks/useIslandInStory";
import { useI18n } from "@/i18n/I18nProvider";
import { isNotFound } from "@/services/wikiService";

/** One segment of the path at the top (design-system.md §3.2). With an address it's a real link, not one step
 *  back: it jumps straight to that screen, however deep the reader is. */
export interface Step {
  label: string;
  href?: string;
}

/**
 * The card over the map that every island and character screen lives in: path at the top, close button, and
 * content that scrolls. The map never remounts under it (see ModalRouter), and is out of reach while it's
 * open (MapCanvasLoader), so Tab stays in here.
 *
 * X, Esc and a click outside all close the whole thing, from any screen. It's `replace` with the address of
 * the map, not `back()`: whoever came in by a direct link has no history to go back through.
 */
export function Modal({ label, path, closeHref, children }: {
  label: string;
  path: Step[];
  closeHref: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = () => router.replace(closeHref);

  // Focus moves into the dialog so the keyboard isn't left behind on the map.
  useEffect(() => closeRef.current?.focus(), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") router.replace(closeHref);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, closeHref]);

  return (
    <div
      // mousedown, not click: a text selection that starts inside the card and
      // releases over the scrim would otherwise close the modal mid-drag.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[2px] animate-[scrim-in_280ms_var(--ease-out-soft)]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        // max-h, not h: island content varies wildly (some have one event, some a dozen),
        // and a fixed height leaves half the card empty on the sparse ones.
        className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-panel animate-[modal-in_280ms_var(--ease-out-soft)]"
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <p className="truncate text-xs text-text-mute">
            {path.map(({ label, href }, i) => (
              <Fragment key={i}>
                {i > 0 && <> <span aria-hidden="true">›</span> </>}
                {href ? (
                  <Link href={href} className="hover:text-primary-600">
                    {label}
                  </Link>
                ) : (
                  <span className={i === path.length - 1 ? "font-medium text-text" : undefined}>{label}</span>
                )}
              </Fragment>
            ))}
          </p>

          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label={t.modal.close}
            title={t.modal.close}
            className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border text-text-mute transition-colors duration-[120ms] hover:text-text"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        {/* scroll-chrome: the app's own thin scrollbar, not the system's (design-system.md §2.7). */}
        <div className="scroll-chrome flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

/** The title of a screen with a list in it, and the search that filters that list. Without a list to
 *  filter, `search` is left out. */
export function ModalTitle({ children, search }: {
  children: ReactNode;
  search?: { value: string; onChange: (value: string) => void; label: string } | false;
}) {
  return (
    <div className="mb-5 flex items-center justify-between gap-2">
      <h1 className="min-w-0 flex-1 truncate text-xl font-medium text-text">{children}</h1>
      {search && (
        <CollapsibleSearchField value={search.value} onChange={search.onChange} placeholder={search.label} ariaLabel={search.label} />
      )}
    </div>
  );
}

/** Where a screen's content stands while it isn't here. */
export function contentStatus(place: IslandInStory, details: UseQueryResult<unknown>) {
  if (details.isError) return isNotFound(details.error) ? "missing" : "failed";
  return place.status === "ready" ? "loading" : place.status;
}

/** The content of a screen once it's here. Until then, what's going on: it's on its way, there's no such
 *  thing, or the API is out of reach — which isn't the same, and can be tried again. */
export function ModalContent<T>({ place, details, loading, notFound, children }: {
  place: IslandInStory;
  details: UseQueryResult<T>;
  loading: string;
  notFound: string;
  children: (data: T) => ReactNode;
}) {
  const { t } = useI18n();
  const queryClient = useQueryClient();

  if (details.data) return children(details.data);

  const status = contentStatus(place, details);

  if (status === "failed") {
    return (
      <div className="flex flex-col items-start gap-3 text-[13px]">
        <p className="text-text-mute">{t.map.error}</p>
        <button
          type="button"
          onClick={() => void queryClient.refetchQueries({ predicate: ({ state }) => state.status === "error" })}
          className="rounded-md border border-border bg-surface px-3 py-1.5 font-medium text-text"
        >
          {t.map.retry}
        </button>
      </div>
    );
  }

  return <p className="text-[13px] text-text-mute">{status === "missing" ? notFound : loading}</p>;
}
