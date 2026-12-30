import { afterEach, describe, expect, it, vi } from "vitest";
import { generateMetadata } from "./page";

/** An island first known in the first arc, where someone else only turns up in the last one. */
function api() {
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(String(input), "http://api.test");

    if (url.pathname.endsWith("/wiki/map")) return Response.json([{ slug: "shells-town", firstAppearanceGlobalOrder: 1 }]);
    if (url.pathname.endsWith("/wiki/arcs")) return Response.json([{ id: 10, globalOrder: 1 }, { id: 20, globalOrder: 2 }]);

    const cast = [{ slug: "zoro", name: "Roronoa Zoro" }];
    if (url.searchParams.get("arcId") === "20") cast.push({ slug: "koby", name: "Koby" });
    return Response.json({ characters: cast });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const metadata = (slug: string, cslug: string) =>
  generateMetadata({ params: Promise.resolve({ locale: "en", slug, cslug }), searchParams: Promise.resolve({}) });

const asked = (fetch: ReturnType<typeof api>) => fetch.mock.calls.map(([url]) => String(url));

describe("character page metadata", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("names a character of the island, whichever arc brings them there", async () => {
    api();

    expect(await metadata("shells-town", "zoro")).toMatchObject({ title: "Roronoa Zoro — One Piece Interactive Map" });
    expect(await metadata("shells-town", "koby")).toMatchObject({
      title: "Koby — One Piece Interactive Map",
      alternates: { canonical: "/en/islands/shells-town/characters/koby" },
    });
  });

  // A request of its own for each made-up name would use up what the API allows this server.
  it.each(["nobody", "../admin", "a".repeat(129)])("asks nothing about %j itself, and isn't listed", async (cslug) => {
    const fetch = api();

    expect(await metadata("shells-town", cslug)).toEqual({ robots: { index: false } });
    expect(asked(fetch)).toHaveLength(3);
    expect(asked(fetch).filter((url) => url.includes("/characters/"))).toEqual([]);
  });

  it("isn't listed on an island that doesn't exist", async () => {
    const fetch = api();

    expect(await metadata("nowhere", "zoro")).toEqual({ robots: { index: false } });
    expect(asked(fetch)).toHaveLength(2);
  });
});
