import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let search = "";
const replace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/en",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(search),
}));

// Imported after the mock so useMapState picks up the mocked next/navigation.
const { useMapState, resolveArcOrder } = await import("./useMapState");

describe("useMapState", () => {
  beforeEach(() => {
    search = "";
    replace.mockClear();
  });

  it("has no active arc when the URL carries none — the spoiler-safe default", () => {
    const { result } = renderHook(() => useMapState());
    expect(result.current.activeArcOrder).toBeNull();
  });

  it("reads a valid ?arc= as the active arc", () => {
    search = "arc=7";
    const { result } = renderHook(() => useMapState());
    expect(result.current.activeArcOrder).toBe(7);
  });

  it.each(["0", "-3", "not-a-number"])("treats ?arc=%s as absent, not a valid arc", (value) => {
    search = `arc=${value}`;
    const { result } = renderHook(() => useMapState());
    expect(result.current.activeArcOrder).toBeNull();
  });

  it("setActiveArcOrder replaces the URL (not push), so scrubbing doesn't pile up history", () => {
    const { result } = renderHook(() => useMapState());

    result.current.setActiveArcOrder(9);

    expect(replace).toHaveBeenCalledTimes(1);
    const [url, options] = replace.mock.calls[0];
    expect(url).toBe("/en?arc=9");
    expect(options).toEqual({ scroll: false });
  });
});

describe("resolveArcOrder", () => {
  const arcs = [{ globalOrder: 1 }, { globalOrder: 2 }];

  it("passes through null unchanged — no arc requested is not an error", () => {
    expect(resolveArcOrder(null, arcs)).toBeNull();
  });

  it("passes through a requested order that matches a known arc", () => {
    expect(resolveArcOrder(2, arcs)).toBe(2);
  });

  // The bug this guards against: a ?arc= from a stale bookmark/link — say, from before
  // a reseed dropped the arc count — must not be treated as "resolved" just because it's
  // a number. Passing it through as-is would leave a downstream arcId lookup unable to
  // ever match, permanently disabling its query (stuck on a loading spinner forever,
  // since a disabled query never reaches an error state on its own).
  it("treats a requested order that matches no arc as absent, not as itself", () => {
    expect(resolveArcOrder(6, arcs)).toBeNull();
  });

  it("treats an empty arc list as no match for any requested order", () => {
    expect(resolveArcOrder(1, [])).toBeNull();
  });
});
