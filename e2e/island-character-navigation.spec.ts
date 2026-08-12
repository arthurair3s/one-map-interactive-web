import { expect, test } from "@playwright/test";

// Direct URL navigation, not a click on the WebGL canvas — clicking an island depends on
// camera framing/pixel position (fitTo, viewport), which is fragile for E2E. Every one of
// these routes now renders the SAME live map + modal a soft nav from the map would show
// (no bare text-only fallback — see frontend-planning.md §8.4), so navigating directly
// still exercises the real modal, breadcrumb, and close behavior deterministically.
// Three levels (island > characters > version), matching design-system.md §3.2's
// breadcrumb — characters got their own screen instead of an inline section on the island.
// Prerequisite: `docker compose up -d postgres api` with the seeded Romance Dawn arc (Shells
// Town / Roronoa Zoro), and `npm run dev` (or Playwright's own webServer).

test("island page renders the map with its modal open, linking to the characters screen", async ({ page }) => {
  await page.goto("/en/islands/shells-town");

  // Two canvases now: the live map behind the modal, and the island's own interactive
  // 3D preview inside it (design-system.md §3.7) — .first() picks the map's.
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Shells Town" })).toBeVisible();

  const charactersLink = page.getByRole("link", { name: /Characters/ });
  await expect(charactersLink).toBeVisible();
  await expect(charactersLink).toHaveAttribute("href", /\/en\/islands\/shells-town\/characters/);
  // The character grid/cards aren't rendered on the island screen anymore — only this
  // link to it. (The island's own prose can legitimately still name a character, e.g.
  // "That swordsman, Roronoa Zoro..." in the description — that's not the grid.)
  await expect(page.getByText("View versions")).toHaveCount(0);
});

test("characters screen lists them over the live map, linking to their version page", async ({ page }) => {
  await page.goto("/en/islands/shells-town/characters?arc=1");

  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Characters" })).toBeVisible();

  const zoroLink = page.getByRole("link", { name: /Roronoa Zoro/ });
  await expect(zoroLink).toBeVisible();
  await expect(zoroLink).toHaveAttribute("href", /\/en\/islands\/shells-town\/characters\/zoro/);
});

test("opening a character shows its revealed versions, and each breadcrumb segment jumps to that level", async ({ page }) => {
  await page.goto("/en/islands/shells-town/characters/zoro?arc=1");

  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Roronoa Zoro" })).toBeVisible();
  // Alabasta/later versions are ahead of arc 1 (Romance Dawn) — only the first version
  // should be reachable yet, same RN09-style accumulation as island events.
  await expect(page.getByText("“Pirate Hunter”")).toBeVisible();

  await page.getByRole("link", { name: "Characters" }).click();
  await expect(page).toHaveURL(/\/en\/islands\/shells-town\/characters(\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Characters" })).toBeVisible();

  await page.getByRole("link", { name: "Shells Town" }).click();
  await expect(page).toHaveURL(/\/en\/islands\/shells-town(\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Shells Town" })).toBeVisible();
});

test("closing from the deepest screen closes the modal entirely, not one level up", async ({ page }) => {
  await page.goto("/en/islands/shells-town/characters/zoro?arc=1");
  await expect(page.getByRole("heading", { level: 1, name: "Roronoa Zoro" })).toBeVisible();

  await page.getByRole("button", { name: "Close" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/en(\?|$)/);
  // The map itself is untouched throughout — it was never a separate page to navigate away from.
  await expect(page.locator("canvas")).toBeVisible();
});
