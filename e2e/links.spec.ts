import { expect, test } from "@playwright/test";

// A character that doesn't exist used to replace the whole page with a server error.
for (const [what, path, message, heading, slug] of [
  ["character", "/en/islands/shells-town/characters/nobody?arc=1", "Character not found.", "Character not found", "nobody"],
  ["island", "/en/islands/nowhere?arc=1", "Island not found.", "Island not found", "nowhere"],
]) {
  test(`a link to ${what === "island" ? "an" : "a"} ${what} that doesn't exist says so right away, over the map`, async ({ page }) => {
    await page.goto(path);

    // Well under the seconds it took to ask the API three more times.
    await expect(page.locator("canvas").first()).toBeVisible();
    await expect(page.getByRole("dialog").getByText(message)).toBeVisible({ timeout: 4000 });
    // The heading is the site's own, never what was typed in the address.
    await expect(page.getByRole("dialog", { name: heading, exact: true })).not.toContainText(slug);
  });
}

test("every page is shared with its own title and a picture that exists", async ({ request }) => {
  for (const [path, title] of [
    ["/pt", "One Piece Interactive Map"],
    ["/pt/islands/shells-town", "Cidade das Conchas"],
    ["/pt/islands/shells-town/characters", "Personagens"],
    ["/pt/islands/shells-town/characters/zoro", "Roronoa Zoro"],
  ]) {
    const html = await (await request.get(path)).text();
    const tag = (property: string) => html.match(new RegExp(`property="${property}" content="([^"]*)"`))?.[1];
    expect(tag("og:title"), path).toContain(title);

    const picture = await request.get(new URL(tag("og:image")!).pathname);
    expect(picture.status(), path).toBe(200);
    expect(picture.headers()["content-type"], path).toBe("image/jpeg");
  }
});
