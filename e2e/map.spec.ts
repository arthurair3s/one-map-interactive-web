import { expect, test } from "@playwright/test";
import spots from "../src/components/map/labelSpots.json";
import en from "../src/i18n/dictionaries/en.json";
import { readApiUrl } from "./global-setup";

// Prerequisite: `docker compose up -d postgres api` in the sibling one-map-interactive
// repo, and `npm run dev` here (or let Playwright's webServer start it).
test("the map boots, renders the WebGL canvas, and throws no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));

  await page.goto("/");
  await expect(page).toHaveURL(/\/(en|pt)$/);
  await expect(page.locator("canvas")).toBeVisible();

  expect(errors).toEqual([]);
});

test("without WebGL it says so, instead of an empty map", async ({ page }) => {
  const uncaught: string[] = [];
  page.on("pageerror", (err) => uncaught.push(String(err)));
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(getContext, this, [type, ...rest]);
    } as typeof getContext;
  });

  await page.goto("/en");
  await expect(page.getByText(en.map.noWebGL)).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveCount(0);

  // An island still opens and reads fine, only without its preview.
  await page.goto("/en/islands/shells-town?arc=1");
  await expect(page.getByRole("dialog").getByRole("heading", { level: 1, name: "Shells Town" })).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(uncaught).toEqual([]);
});

test("the map opens on the first arc when the URL names none", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("slider")).toHaveValue("0");
});

test("the desktop timeline steps by sagas and updates the URL", async ({ page }) => {
  await page.goto("/pt");
  const slider = page.getByRole("slider");
  await expect(slider).toHaveValue("0");
  await expect(slider).toHaveAttribute("aria-valuetext", "East Blue");

  await slider.fill("1");
  await expect(slider).toHaveValue("1");
  await expect(slider).toHaveAttribute("aria-valuetext", "Alabasta");
  await expect(page).toHaveURL(/\/pt\?arc=11$/);
});

test("the mobile pill navigates sagas and opens the saga picker", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pt");
  await expect(page.getByRole("slider")).toBeHidden();

  const toggle = page.getByRole("button", { name: /Saga · 1\/6/ });
  await expect(toggle).toContainText("East Blue");

  await page.getByRole("button", { name: "Próxima saga" }).click();
  await expect(page).toHaveURL(/\/pt\?arc=11$/);
  await expect(page.getByRole("button", { name: /Saga · 2\/6/ })).toContainText("Alabasta");

  await page.getByRole("button", { name: /Saga · 2\/6/ }).click();
  const listbox = page.getByRole("listbox", { name: "Sagas" });
  await expect(listbox).toBeVisible();
  await listbox.getByRole("option", { name: /Water 7/ }).click();

  await expect(listbox).toBeHidden();
  await expect(page).toHaveURL(/\/pt\?arc=17$/);
  await expect(page.getByRole("button", { name: /Saga · 4\/6/ })).toContainText("Water 7");
});

// The first click takes the camera to the island and marks it, the second opens it. Marking used to
// rearrange the names, so that the second click hit a neighbor and marked that one instead.
test("clicking a name twice opens its island", async ({ page, request }) => {
  // The trip is instant: rendered on the CPU, this view runs at a couple of frames per second.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const islands: { slug: string; coordinates: { x: number; z: number } }[] = await (await request.get(`${readApiUrl()}/wiki/map`)).json();
  const { x, z } = islands.find(({ slug }) => slug === "shells-town")!.coordinates;
  // Close enough for the letters to have the size of the world, 26 units, with Shells Town in the
  // middle of the screen.
  const height = 1120;
  await page.addInitScript((view) => sessionStorage.setItem("one-map:camera", view), JSON.stringify({ x, z, height }));
  await page.goto("/en");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForLoadState("networkidle");

  const screen = page.viewportSize()!;
  const pixelsPerUnit = (height: number) => screen.height / (2 * Math.tan((20 * Math.PI) / 180) * height * 1.25);
  const [, , top, bottom] = spots["shells-town"].box;
  const clickBelow = (units: number, height: number) => page.mouse.click(screen.width / 2, screen.height / 2 + units * pixelsPerUnit(height));

  // The first click counts only once the name has faded in.
  const marked = () => page.evaluate(() => sessionStorage.getItem("one-map:selected-island"));
  await expect(async () => {
    await clickBelow(bottom + 20, height);
    await expect.poll(marked, { timeout: 2000 }).not.toBeNull();
  }).toPass();
  await expect(page).toHaveURL(/\/en$/);

  // Now the island itself is in the middle, closer, with its name right under it.
  const focused: number = await page.evaluate(() => JSON.parse(sessionStorage.getItem("one-map:camera")!).height);
  expect(focused).toBeLessThan(height / 2);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await clickBelow((bottom - top) / 2 + 14, focused);
  await expect(page).toHaveURL(/\/islands\/shells-town/);
});
