import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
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
vi.mock("@/lib/webgl", () => ({ hasWebGL: () => false }));

// It used to be an empty page with a timeline over it.
it("says so when the browser can't draw the map", () => {
  const t = getDictionary("en");
  render(<I18nProvider locale="en" t={t}><MapCanvas /></I18nProvider>);

  expect(screen.getByText(t.map.noWebGL)).toBeInTheDocument();
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
});
