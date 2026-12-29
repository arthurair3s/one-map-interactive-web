import { expect, test } from "@playwright/test";

// The map's own buttons used to come right after the last one in the modal.
for (const path of ["/en/islands/shells-town?arc=1", "/en/islands/shells-town/characters?arc=1", "/en/islands/shells-town/characters/zoro?arc=1"]) {
  test(`Tab never reaches the map under the modal: ${path}`, async ({ page }) => {
    await page.goto(path);
    // Next's own button, there only in development: Tab stops at it too, and its tooltip takes the first Escape.
    await page.addStyleTag({ content: "nextjs-portal { display: none }" });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("canvas").first()).toBeVisible();

    const inside = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const { activeElement } = document;
        if (!activeElement || activeElement === document.body) return "page";
        return activeElement.closest("[role=dialog]") ? "modal" : activeElement.outerHTML.slice(0, 120);
      });
      inside.add(where);
    }
    inside.delete("page");
    expect([...inside]).toEqual(["modal"]);

    // And the map is itself again once it closes.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Zoom in" }).click();
  });
}

// Known from before the first arc, they had no arc to be read at without one in the address.
test("a bare link to a place off the route opens it", async ({ page }) => {
  await page.goto("/en/islands/tequila-wolf");
  await expect(page.getByRole("heading", { level: 1, name: "Tequila Wolf" })).toBeVisible();
});

test("with the API down the modal says so, and gets the island when it's back", async ({ page }) => {
  await page.route("**/api/v1/wiki/islands/**", (route) => route.abort());
  await page.goto("/en/islands/shells-town?arc=1");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Couldn't reach the API.")).toBeVisible();

  await page.unroute("**/api/v1/wiki/islands/**");
  await dialog.getByRole("button", { name: "Try again" }).click();
  await expect(dialog.getByRole("heading", { level: 1, name: "Shells Town" })).toBeVisible();
});
