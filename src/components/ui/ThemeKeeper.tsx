"use client";

import { useLayoutEffect } from "react";
import { applyStoredTheme, THEME_SCRIPT } from "@/lib/theme";

/** Brings back the theme the reader chose, wherever they come in: the settings panel may never be opened. */
export function ThemeKeeper() {
  // The script only runs when the page arrives from the server. Switching language builds <html> again,
  // without the attribute, and a script put there by React doesn't run.
  useLayoutEffect(applyStoredTheme, []);

  return (
    <script
      // React complains about rendering a script that won't run: in the browser it's just text.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  );
}
