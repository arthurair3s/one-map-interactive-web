import { afterEach, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status }));
const path = (url: string) => new URL(url).pathname;

afterEach(() => vi.unstubAllGlobals());

it("lists the map and every island, in each language, each with its twins", async () => {
  answer(200, [{ slug: "loguetown" }, { slug: "tequila-wolf" }]);
  const pages = await sitemap();

  expect(pages.map(({ url }) => path(url))).toEqual([
    "/pt", "/en", "/pt/islands/loguetown", "/en/islands/loguetown", "/pt/islands/tequila-wolf", "/en/islands/tequila-wolf",
  ]);
  for (const { url, alternates } of pages) {
    const { "x-default": anyone, ...twins } = alternates!.languages!;
    expect(Object.values(twins)).toContain(url);
    expect(path(anyone!)).toBe(path(url).replace(/^\/(pt|en)/, "") || "/");
  }
});

// A short list would say that the islands are gone. Failing says to come back later.
it("fails with the API, instead of leaving the islands out", async () => {
  answer(503, {});
  await expect(sitemap()).rejects.toThrow();
});
