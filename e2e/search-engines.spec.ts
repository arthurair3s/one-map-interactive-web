import { expect, test } from "@playwright/test";

const attribute = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const pathOf = (url: string) => new URL(url).pathname;

/** What a page tells search engines, read from the HTML as they get it. */
function read(html: string) {
  const tags = html.match(/<(?:link|meta)[^>]*>/g) ?? [];
  const meta = (name: string) => attribute(tags.find((tag) => tag.includes(`name="${name}"`)) ?? "", "content");

  return {
    canonical: attribute(tags.find((tag) => tag.includes('rel="canonical"')) ?? "", "href"),
    twins: Object.fromEntries(tags.filter((tag) => /hreflang=/i.test(tag)).map((tag) => [attribute(tag.replace("hrefLang", "hreflang"), "hreflang"), attribute(tag, "href")])),
    description: meta("description"),
    robots: meta("robots"),
  };
}

// Some of it is sent after the page has started, except to whoever reads only the HTML.
test.use({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });

test("robots.txt points to a sitemap whose every page exists, stands for itself and knows its twin", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  const map = await (await request.get(pathOf(robots.match(/^Sitemap: (.+)$/m)![1]))).text();
  const listed = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => pathOf(url));
  expect(listed).toEqual(expect.arrayContaining(["/pt", "/en", "/pt/islands/shells-town", "/en/islands/tequila-wolf"]));

  const descriptions = new Map<string, string>();
  for (const page of listed) {
    const response = await request.get(page);
    expect(response.status(), page).toBe(200);

    const { canonical, twins, description, robots } = await read(await response.text());
    expect(pathOf(canonical!), page).toBe(page);
    expect(robots, page).toBeUndefined();
    expect(Object.keys(twins).sort(), page).toEqual(["en", "pt", "x-default"]);
    expect(pathOf(twins[page.slice(1, 3)]!), page).toBe(page);
    for (const twin of [twins.pt!, twins.en!]) expect(listed, page).toContain(pathOf(twin));

    expect(description, page).toBeTruthy();
    expect(descriptions.get(description!), `${page} says the same as another page`).toBeUndefined();
    descriptions.set(description!, page);
  }
});

test("each arc of an island is the same page, and one that doesn't exist isn't listed", async ({ request }) => {
  const at = async (page: string) => read(await (await request.get(page)).text());

  expect(pathOf((await at("/pt/islands/shells-town?arc=6")).canonical!)).toBe("/pt/islands/shells-town");
  expect((await at("/pt/islands/nowhere")).robots).toContain("noindex");
  expect((await at("/pt/islands/shells-town/characters/nobody")).robots).toContain("noindex");
});

test("an address with no language takes each visitor to theirs", async ({ request }) => {
  const from = async (language: string) => (await request.get("/islands/shells-town", { headers: { "accept-language": language }, maxRedirects: 0 })).headers().location;

  expect(pathOf(new URL(await from("pt-BR,pt;q=0.9"), "http://localhost").href)).toBe("/pt/islands/shells-town");
  expect(pathOf(new URL(await from("fr"), "http://localhost").href)).toBe("/en/islands/shells-town");
});
