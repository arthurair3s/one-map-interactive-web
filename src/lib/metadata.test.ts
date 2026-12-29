import { notFound } from "next/navigation";
import { describe, expect, it } from "vitest";
import { metadataOrDefault } from "./metadata";

describe("metadataOrDefault", () => {
  it("is whatever the page says", async () => {
    expect(await metadataOrDefault(async () => ({ title: "Loguetown" }))).toEqual({ title: "Loguetown" });
  });

  // It used to take the whole page down with it, map included.
  it("falls back to the site's own when the API fails", async () => {
    expect(await metadataOrDefault(async () => { throw new Error("GET /wiki/map failed with 500"); })).toEqual({});
  });

  it("lets through what Next itself throws", async () => {
    await expect(metadataOrDefault(async () => notFound())).rejects.toThrow();
  });
});
