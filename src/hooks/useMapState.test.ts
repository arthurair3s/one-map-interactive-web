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
const { useMapState } = await import("./useMapState");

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
