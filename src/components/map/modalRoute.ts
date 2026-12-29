// /<locale>/islands/<slug>[/characters[/<cslug>]]
const ISLAND_ROUTE = /^\/[^/]+\/islands\/([^/]+)(\/characters(?:\/([^/]+))?)?\/?$/;

/** Which screen of the modal an address opens, or null when it's just the map. */
export function modalAt(pathname: string) {
  const match = pathname.match(ISLAND_ROUTE);
  if (!match) return null;

  const [, island, characters, character] = match;
  return { island, characters: Boolean(characters), character: character as string | undefined };
}
