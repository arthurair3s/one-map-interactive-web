import { expect, test } from "@playwright/test";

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
