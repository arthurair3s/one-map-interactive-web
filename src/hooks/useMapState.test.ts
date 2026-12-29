import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let search = "";
const replace = vi.spyOn(window.history, "replaceState");

vi.mock("next/navigation", () => ({
  usePathname: () => "/en",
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

  it("setActiveArcOrder replaces the URL in place: no history piling up, and no request to the server", () => {
    const { result } = renderHook(() => useMapState());

    result.current.setActiveArcOrder(9);

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0][2]).toBe("/en?arc=9");
  });
});
