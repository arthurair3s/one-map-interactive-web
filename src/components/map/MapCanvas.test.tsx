import { render, screen } from "@testing-library/react";
import { useLayoutEffect, useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MapCanvas } from "./MapCanvas";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({}),
}));
vi.mock("@/hooks/useWiki", () => ({
  useWikiMap: () => ({ data: [], isPending: false, isError: false }),
  useWikiArcs: () => ({
    data: [{
      id: 1,
      name: "Romance Dawn",
      slug: "romance-dawn",
      order: 1,
      globalOrder: 1,
      sagaId: 1,
      sagaName: "East Blue",
      sagaSlug: "east-blue",
      sagaOrder: 1,
    }],
    isPending: false,
    isError: false,
  }),
}));
// What the real one does with `gl`, without a size to measure: it waits for a renderer, and draws nothing until then.
vi.mock("@react-three/fiber", async (original) => ({
  ...(await original<typeof import("@react-three/fiber")>()),
  Canvas: function Canvas({ gl }: { gl: (props: { canvas: HTMLCanvasElement }) => unknown }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => void gl({ canvas: ref.current! }));
    return <canvas ref={ref} data-testid="map" />;
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// It used to be an empty page with a timeline over it.
it("says so when the browser can't draw the map", () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  // three.js tells the console why.
  vi.spyOn(console, "error").mockImplementation(() => {});
  const t = getDictionary("en");
  render(<I18nProvider locale="en" t={t}><MapCanvas /></I18nProvider>);

  expect(getContext).toHaveBeenCalled();
  expect(screen.getByText(t.map.noWebGL)).toBeInTheDocument();
  expect(screen.queryByTestId("map")).not.toBeInTheDocument();
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
});
