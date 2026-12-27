import { expect, test } from "@playwright/test";
import spots from "../src/components/map/labelSpots.json";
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

test("the map opens on the first arc when the URL names none", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("slider")).toHaveValue("0");
});

// Marking an island used to rearrange the names: the one just clicked ran from the cursor, a
// neighbor slid under it, and clicking again marked that one instead of opening the first.
test("clicking a name twice in the same spot opens its island", async ({ page, request }) => {
  // Close enough for the letters to have the size of the world, 13 units, with Shells Town in
  // the middle of the screen: marking it doesn't move the camera.
  const height = 560;
  const islands: { slug: string; coordinates: { x: number; z: number } }[] = await (await request.get(`${readApiUrl()}/wiki/map`)).json();
  const { x, z } = islands.find(({ slug }) => slug === "shells-town")!.coordinates;
  await page.addInitScript((view) => sessionStorage.setItem("one-map:camera", view), JSON.stringify({ x, z, height }));
  await page.goto("/en");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForLoadState("networkidle");

  const screen = page.viewportSize()!;
  const pixelsPerUnit = screen.height / (2 * Math.tan((20 * Math.PI) / 180) * height * 1.25);
  const [, , , bottom] = spots["shells-town"].box;
  const name = { x: screen.width / 2, y: screen.height / 2 + (bottom + 10) * pixelsPerUnit };

  // Rendered on the CPU this view runs at a couple of frames per second: the first click counts only
  // once the name has faded in, and the page takes a while to open after the second.
  const marked = () => page.evaluate(() => sessionStorage.getItem("one-map:selected-island"));
  await expect(async () => {
    await page.mouse.click(name.x, name.y);
    await expect.poll(marked, { timeout: 2000 }).not.toBeNull();
  }).toPass();
  await expect(page).toHaveURL(/\/en$/);

  await page.mouse.click(name.x, name.y);
  await expect(page).toHaveURL(/\/islands\/shells-town/);
});
