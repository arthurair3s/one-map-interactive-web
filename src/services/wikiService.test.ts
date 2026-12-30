import { afterEach, describe, expect, it, vi } from "vitest";
import { getCharacterDetails, getIslandDetails, isNotFound, retryDelayMs, worthRetrying } from "./wikiService";

const ask = () => getCharacterDetails("nobody", 1, "en");
const failure = () => ask().then(() => null, (error: unknown) => error);

function answer(status: number, headers: Record<string, string> = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response("{}", { status, headers }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** The error the service throws for an answer like this one. */
function refusal(status: number, retryAfter?: string) {
  answer(status, retryAfter === undefined ? {} : { "Retry-After": retryAfter });
  return failure();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe.each([
  ["getIslandDetails", getIslandDetails, "islands"],
  ["getCharacterDetails", getCharacterDetails, "characters"],
])("%s slug", (_name, details, kind) => {
  it.each(["", "../admin", "..%2Fadmin", "foo?bar=1", "a#b", "a/b", "Zoro", "zoro_1", "zoro\n", "a".repeat(129)])(
    "says %j isn't there, without asking the API",
    async (slug) => {
      const fetch = answer(200);

      const error = await details(slug, 1, "en").then(() => null, (reason: unknown) => reason);

      expect(error).toMatchObject({ status: 404 });
      expect(isNotFound(error)).toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it.each(["shells-town", "luffy-2", "a".repeat(128)])("asks for %j", async (slug) => {
    const fetch = answer(200);

    await details(slug, 1, "en");

    expect(String(fetch.mock.calls[0][0])).toContain(`/wiki/${kind}/${slug}/details?arcId=1&locale=en`);
  });
});

describe("fetch options", () => {
  it("gives up on an API that doesn't answer in 8 seconds", async () => {
    const signal = new AbortController().signal;
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
    const fetch = answer(200);

    await ask();

    expect(timeout).toHaveBeenCalledWith(8_000);
    expect(fetch.mock.calls[0][1]?.signal).toBe(signal);
  });

  it("keeps the server's answer for 5 minutes", async () => {
    vi.stubGlobal("window", undefined);
    const fetch = answer(200);

    await ask();

    expect(fetch.mock.calls[0][1]?.next).toEqual({ revalidate: 300 });
  });

  it("leaves Next's cache out of the browser's request", async () => {
    const fetch = answer(200);

    await ask();

    expect(fetch.mock.calls[0][1]).not.toHaveProperty("next");
  });
});

describe("Retry-After", () => {
  it("reads whole seconds", async () => {
    expect(await refusal(503, "12")).toMatchObject({ status: 503, retryAfterSeconds: 12 });
    expect(await refusal(429, "0")).toMatchObject({ retryAfterSeconds: 0 });
  });

  it("reads an HTTP date as the time left until it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));

    expect(await refusal(503, "Wed, 30 Dec 2026 12:00:09 GMT")).toMatchObject({ retryAfterSeconds: 9 });
    expect(await refusal(503, "Wed Dec 30 12:00:09 2026")).toMatchObject({ retryAfterSeconds: 9 });
  });

  it.each(["-5", "1.5", "soon", "", "Wed, 30 Dec 2020 12:00:00 GMT"])("ignores %j", async (value) => {
    expect(await refusal(503, value)).toHaveProperty("retryAfterSeconds", undefined);
  });

  it("is absent when the API doesn't send it", async () => {
    expect(await refusal(503)).toHaveProperty("retryAfterSeconds", undefined);
  });
});

describe("worthRetrying", () => {
  // Asking three more times for what doesn't exist kept the reader waiting 13 seconds for "not found".
  // And a 429 asked again only adds to what got it refused.
  it.each([400, 404, 429])("gives up at once on a %i", async (status) => {
    expect(worthRetrying(0, await refusal(status))).toBe(false);
  });

  it.each([500, 503])("insists twice on a %i", async (status) => {
    const trouble = await refusal(status);

    expect(worthRetrying(0, trouble)).toBe(true);
    expect(worthRetrying(1, trouble)).toBe(true);
    expect(worthRetrying(2, trouble)).toBe(false);
  });

  it("insists twice when the API is out of reach", () => {
    const offline = new TypeError("Failed to fetch");

    expect(worthRetrying(1, offline)).toBe(true);
    expect(worthRetrying(2, offline)).toBe(false);
  });

  it("insists twice when the API takes too long", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort(new DOMException("Too slow", "TimeoutError")));
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => Promise.reject(init.signal?.reason));
    const timedOut = await failure();

    expect(timedOut).toMatchObject({ name: "TimeoutError" });
    expect(worthRetrying(1, timedOut)).toBe(true);
    expect(worthRetrying(2, timedOut)).toBe(false);
  });
});

describe("retryDelayMs", () => {
  it("waits what a 503 asks for, up to 15 seconds", async () => {
    expect(retryDelayMs(0, await refusal(503, "7"))).toBe(7_000);
    expect(retryDelayMs(1, await refusal(503, "600"))).toBe(15_000);
  });

  it("otherwise doubles the wait, with jitter, up to 15 seconds", async () => {
    const trouble = await refusal(503);
    const random = vi.spyOn(Math, "random").mockReturnValue(0);

    expect([0, 1, 10].map((attempt) => retryDelayMs(attempt, trouble))).toEqual([500, 1_000, 7_500]);

    random.mockReturnValue(0.5);
    expect([0, 1, 10].map((attempt) => retryDelayMs(attempt, trouble))).toEqual([750, 1_500, 11_250]);
  });

  it("only takes Retry-After from a 503", async () => {
    const trouble = await refusal(500, "7");
    vi.spyOn(Math, "random").mockReturnValue(0);

    expect(retryDelayMs(0, trouble)).toBe(500);
  });
});
