export type Theme = "light" | "dark";

const KEY = "theme";
const DARK_SYSTEM = "(prefers-color-scheme: dark)";

/** What applyTheme does, as text: the page runs it before the first paint, with no code loaded yet. */
export const THEME_SCRIPT = `var t;try{t=localStorage.getItem("${KEY}")}catch(e){}document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("${DARK_SYSTEM}").matches?"dark":"light"`;

function storedTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    // Storage unavailable: nothing was ever chosen.
    return null;
  }
}

/** The reader's choice or, without one, the system's. */
export const currentTheme = (): Theme => storedTheme() ?? (window.matchMedia(DARK_SYSTEM).matches ? "dark" : "light");

/** Writes data-theme on <html>, which is what picks the palette in globals.css: no component knows about
 *  themes. */
export function applyTheme() {
  document.documentElement.dataset.theme = currentTheme();
}

/** Applies it now and whenever the system changes its own, at sunset for one. Returns how to stop. */
export function keepTheme() {
  const system = window.matchMedia(DARK_SYSTEM);
  applyTheme();
  system.addEventListener("change", applyTheme);
  return () => system.removeEventListener("change", applyTheme);
}

export function chooseTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // It just won't be remembered.
  }
  document.documentElement.dataset.theme = theme;
}
