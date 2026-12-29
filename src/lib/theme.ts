export type Theme = "light" | "dark";

const KEY = "theme";

/** What applyStoredTheme does, as text: the page runs it before the first paint, with no code loaded yet. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

function storedTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    // Storage unavailable: nothing was ever chosen.
    return null;
  }
}

/** What's on screen: the reader's choice or, without one, the system's (globals.css). */
export const currentTheme = (): Theme =>
  storedTheme() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

/** Writes data-theme on <html>, which is what the token blocks in globals.css key off: no component
 *  knows about themes. */
export function applyStoredTheme() {
  const theme = storedTheme();
  if (theme) document.documentElement.dataset.theme = theme;
}

export function chooseTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // It just won't be remembered.
  }
}
