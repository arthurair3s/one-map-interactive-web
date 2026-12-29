import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** The tokens of a block, by the selector that opens it. */
function tokensOf(selector: string) {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

const light = tokensOf(":root");
const themes = { light, dark: { ...light, ...tokensOf(':root[data-theme="dark"]') } as Record<string, string> };

/** How much light a color gives off, and how far apart two of them are: from 1 to 21 (WCAG 2). */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [dim, bright] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (bright + 0.05) / (dim + 0.05);
}

describe.each(Object.entries(themes))("%s theme", (_, tokens) => {
  const color = (name: string): string => {
    const alias = tokens[name].match(/^var\(--([\w-]+)\)$/)?.[1];
    return alias ? color(alias) : tokens[name];
  };

  // Every text of the interface is small (under 24px), and the minimum for small text is 4.5.
  it.each([
    ["text", "surface"],
    ["text", "primary-100"], // the place marked in the search
    ["text-soft", "surface"],
    ["text-soft", "ground"], // "no image"
    ["text-soft", "primary-100"],
    ["text-mute", "surface"],
    ["text-mute", "ground"], // loading and error, before there's a map
    ["primary-600", "surface"], // names of arcs, "see versions"
    ["accent-700", "accent-100"], // bounties
    ["success", "success-bg"],
    ["warning", "warning-bg"],
    ["danger", "danger-bg"],
  ])("%s is easy to read on %s", (text, background) => {
    expect(contrast(color(text), color(background))).toBeGreaterThanOrEqual(4.5);
  });
});

// There used to be two, one for the reader's choice and one for the system's, to be changed together.
it("there's a single dark palette", () => {
  expect(css).not.toContain("prefers-color-scheme");
  expect(css.match(/--surface:/g)).toHaveLength(2);
});

// Tailwind has a palette of its own, that knows nothing of these tokens nor of the dark theme.
it("no component reaches for a color that isn't a token", () => {
  const files = readdirSync("src/components", { recursive: true, encoding: "utf8" }).filter((file) => /(?<!\.test)\.tsx$/.test(file));
  const strays = files.flatMap((file) =>
    [...readFileSync(`src/components/${file}`, "utf8").matchAll(/\b(?:text|bg|border)-(?:neutral|gray|slate|zinc|stone|red|orange|amber|yellow|green|blue|sky|indigo)-\d+/g)].map(([name]) => `${file}: ${name}`),
  );

  expect(files.length).toBeGreaterThan(20);
  expect(strays).toEqual([]);
});
