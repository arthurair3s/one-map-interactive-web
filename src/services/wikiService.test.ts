import { afterEach, describe, expect, it, vi } from "vitest";
import { getCharacterDetails, worthRetrying } from "./wikiService";

const answer = (status: number) => vi.stubGlobal("fetch", async () => new Response("{}", { status }));
const failure = () => getCharacterDetails("nobody", 1, "en").then(() => null, (error: unknown) => error);

describe("worthRetrying", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Asking three more times for what doesn't exist kept the reader waiting 13 seconds for "not found".
  it("gives up at once on what the API says isn't there", async () => {
    answer(404);
    expect(worthRetrying(0, await failure())).toBe(false);
  });

  it("insists a few times when the API itself is in trouble, or out of reach", async () => {
    answer(503);
    const trouble = await failure();
    expect(worthRetrying(0, trouble)).toBe(true);
    expect(worthRetrying(3, trouble)).toBe(false);
    expect(worthRetrying(0, new TypeError("Failed to fetch"))).toBe(true);
  });
});
