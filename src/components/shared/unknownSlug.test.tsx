import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CharacterModal } from "@/components/character/CharacterModal";
import { IslandCharactersModal } from "@/components/island/IslandCharactersModal";
import { IslandModal } from "@/components/island/IslandModal";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams("arc=1"),
}));

// A link can carry any text in place of a name. None of it may show up as the site's own words.
const SLUG = "your-account-was-hacked";

const open = (locale: Locale, screenOf: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider locale={locale} t={getDictionary(locale)}>{screenOf}</I18nProvider>
    </QueryClientProvider>,
  );

/** The map and the arcs answer; what's asked about the slug gets `status`. */
const api = (status: number) =>
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (String(url).includes(SLUG)) return new Response("{}", { status });
    return new Response(JSON.stringify(String(url).includes("/arcs") ? [{ id: 1, globalOrder: 1 }] : []), { status: 200 });
  }));

describe.each(["en", "pt"] as const)("a link to what doesn't exist, in %s", (locale) => {
  const t = getDictionary(locale);
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["island", <IslandModal key="i" slug={SLUG} />, t.island.notFoundTitle, t.island.notFound],
    ["island's characters", <IslandCharactersModal key="l" islandSlug={SLUG} />, t.island.characters, t.island.notFound],
    ["character", <CharacterModal key="c" islandSlug="shells-town" characterSlug={SLUG} />, t.character.notFoundTitle, t.character.notFound],
  ])("%s: says it wasn't found, without repeating the address", async (_, screenOf, label, message) => {
    api(404);
    open(locale, screenOf);

    expect(await screen.findByText(message)).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: label });
    expect(dialog).not.toHaveTextContent(SLUG);
  });

  it("nor while the API is out of reach", async () => {
    api(503);
    open(locale, <IslandModal slug={SLUG} />);

    expect(await screen.findByText(t.map.error)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: t.island.title })).not.toHaveTextContent(SLUG);
  });
});
