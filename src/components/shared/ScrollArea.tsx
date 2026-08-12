import type { ReactNode } from "react";

/** Scrollable container with the app's own thin, chrome-toned scrollbar (design-system.md
 *  §2.7, `.scroll-chrome` in globals.css) instead of the OS default — used by every modal
 *  content area, so all three (island, characters, character) pick up the same look from
 *  one place instead of restyling `overflow-y-auto` independently. `className` is for
 *  layout only (sizing/spacing); the scroll behaviour and its styling are fixed here. */
export function ScrollArea({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`scroll-chrome overflow-y-auto ${className}`}>{children}</div>;
}
