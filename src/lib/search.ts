/** Without accents or capitals: "gemeos" has to find "Gêmeos", typed in a hurry on a phone. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Whether any of the texts has what was typed. Nothing typed matches everything. */
export const matches = (query: string, ...texts: string[]) => texts.some((text) => plain(text).includes(plain(query)));

/** What has the typed text in its name: first the names that start with it, then those with a word that
 *  does, then the rest. Alphabetical within each. */
export function findByName<T extends { name: string }>(items: T[], query: string): T[] {
  const wanted = plain(query);
  const rank = (name: string) => {
    const at = plain(name).indexOf(wanted);
    return at === 0 ? 0 : /[\s(]/.test(plain(name)[at - 1]) ? 1 : 2;
  };

  return items
    .filter(({ name }) => matches(query, name))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}
