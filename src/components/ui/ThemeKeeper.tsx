"use client";

import { useLayoutEffect } from "react";
import { keepTheme, THEME_SCRIPT } from "@/lib/theme";

/** Puts the page in the reader's theme, wherever they come in: the settings panel may never be opened. */
export function ThemeKeeper() {
  // The script only runs when the page arrives from the server. Switching language builds <html> again,
  // without the attribute, and a script put there by React doesn't run.
  useLayoutEffect(keepTheme, []);

  return (
    <script
      // React complains about rendering a script that won't run: in the browser it's just text.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  );
}
