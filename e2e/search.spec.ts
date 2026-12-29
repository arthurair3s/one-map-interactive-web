import { expect, test, type Page } from "@playwright/test";
import { readApiUrl } from "./global-setup";

const view = (page: Page): Promise<{ x: number; z: number; height: number }> => page.evaluate(() => JSON.parse(sessionStorage.getItem("one-map:camera")!));

// A small window: without a graphics card the map is drawn on the CPU, pixel by pixel.
test.use({ viewport: { width: 480, height: 400 } });

async function openSearch(page: Page) {
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByRole("button", { name: "Search island…" }).click();
  return page.getByRole("combobox");
}

// The way to an island without a mouse: the map itself is a drawing, with nothing in it to reach by Tab.
test("the keyboard alone finds an island, flies there, opens it and comes back", async ({ page, request }) => {
  await page.goto("/en?arc=6");
  await openSearch(page);
  const before = await view(page);

  await page.keyboard.type("logue");
  await expect(page.getByRole("option")).toHaveText(["Loguetown"]);
  await page.keyboard.press("Enter");

  const map: { slug: string; coordinates: { x: number } }[] = await (await request.get(`${readApiUrl()}/wiki/map`)).json();
  const { x } = map.find(({ slug }) => slug === "loguetown")!.coordinates;
  await expect.poll(async () => Math.abs((await view(page)).x - x)).toBeLessThan(100);
  expect((await view(page)).height).toBeLessThan(before.height / 5);
  await expect(page).toHaveURL(/\/en\?arc=6$/);

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/islands\/loguetown\?arc=6/);
  await expect(page.getByRole("dialog", { name: "Loguetown" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search island…" })).toBeFocused();
});

test("the list never tells what's ahead in the story", async ({ page }) => {
  await page.goto("/en?arc=1");
  await openSearch(page);
  await expect(page.getByRole("option", { name: "Shells Town" })).toBeVisible();

  await page.keyboard.type("logue");
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("scrolling the list scrolls the list, not the map", async ({ page }) => {
  await page.goto("/en?arc=8");
  await openSearch(page);
  const before = await view(page);

  const list = page.getByRole("listbox");
  const last = page.getByRole("option").last();
  await expect(last).not.toBeInViewport();
  await page.getByRole("option").first().hover();
  // Scroll enough to cover the whole list, however many places the map grows to.
  const height = await list.evaluate((el) => el.scrollHeight);
  for (let gone = 0; gone < height; gone += 400) await page.mouse.wheel(0, 400);

  await expect(last).toBeInViewport();
  expect(await view(page)).toEqual(before);
});
