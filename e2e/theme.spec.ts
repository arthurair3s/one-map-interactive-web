import { expect, test } from "@playwright/test";

// The theme used to come back only when the settings panel was opened.
test("the theme the reader chose is there from the start, and stays when the language changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  const html = page.locator("html");

  // Before any of the page's own code runs: anything later would flash the wrong theme.
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/pt", { waitUntil: "domcontentloaded" });
  await expect(html).toHaveAttribute("data-theme", "light");

  await page.unroute("**/_next/static/**/*.js*");
  await page.goto("/pt");
  await page.getByRole("button", { name: "Configurações" }).click();
  await page.getByRole("link", { name: "EN" }).click();
  await expect(html).toHaveAttribute("lang", "en");
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("without a choice the theme is the system's, and changes with it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/pt");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
});
