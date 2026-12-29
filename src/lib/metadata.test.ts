import { notFound } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getMap } from "@/services/wikiService";
import { pageMetadata, summary } from "./metadata";

const ALTERNATES = {
  canonical: "/pt/islands/loguetown",
  languages: { pt: "/pt/islands/loguetown", en: "/en/islands/loguetown", "x-default": "/islands/loguetown" },
};
const page = (build?: Parameters<typeof pageMetadata>[2]) => pageMetadata("pt", "/islands/loguetown", build);

describe("pageMetadata", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is what the page says, with its address and its twin in the other language", async () => {
    expect(await page(async () => ({ title: "Loguetown" }))).toEqual({ title: "Loguetown", alternates: ALTERNATES });
    expect(await page()).toEqual({ alternates: ALTERNATES });
  });

  it("sends whoever speaks neither to the address with no language, that picks one", async () => {
    expect((await pageMetadata("en", "")).alternates?.languages).toEqual({ pt: "/pt", en: "/en", "x-default": "/" });
  });

  // It used to take the whole page down with it, map included.
  it("falls back to the site's own when the API fails, and still stands for its address", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    expect(await page(async () => { await getMap("pt"); return {}; })).toEqual({ alternates: ALTERNATES });
  });

  it("asks not to be listed when there's no such thing, said by the page or by the API", async () => {
    expect(await page(async () => null)).toEqual({ robots: { index: false } });

    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    expect(await page(async () => { await getMap("pt"); return {}; })).toEqual({ robots: { index: false } });
  });

  it("lets through what Next itself throws", async () => {
    await expect(page(async () => notFound())).rejects.toThrow();
  });
});

describe("summary", () => {
  it("leaves a short text alone", () => {
    expect(summary("Uma ponte colossal.")).toBe("Uma ponte colossal.");
  });

  it("cuts a long one between words, with no loose comma before the end", () => {
    expect(summary("A última parada do East Blue, antes da Grand Line", 30)).toBe("A última parada do East Blue…");
    expect(summary("palavra ".repeat(60)).length).toBeLessThanOrEqual(160);
  });
});
