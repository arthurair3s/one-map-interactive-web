import type { Locale } from "@/i18n/config";
import type { CharacterDetails, IslandDetails, WikiArc, WikiMapItem, WikiSaga } from "@/types/wiki";

// This module runs both in the browser (TanStack Query hooks) and on the server
// (generateMetadata in the island/character routes) — the two need different addresses
// when the server is itself inside a Docker container. NEXT_PUBLIC_API_URL is what the
// *browser* can reach (baked into the client bundle at build time, so it has to be a
// host-facing URL). API_URL is a server-only override read at request time: unset in dev
// and on Vercel (server and browser share the same reachable URL there), but set in
// docker-compose.yml to the api service's internal address (`api:8080`, not
// `localhost:5000`) — `localhost` inside the frontend container is the container itself,
// not the api container, so a server-side fetch to it fails with ECONNREFUSED.
const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL;

class ApiError extends Error {
  constructor(path: string, readonly status: number) {
    super(`GET ${path} failed with ${status}`);
  }
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/** Whether to ask again after a failure. Not when the API answered that it isn't there, or that the
 *  question is wrong: it'd say the same, and the reader would wait for nothing. */
export const worthRetrying = (failures: number, error: unknown) =>
  failures < 3 && !(error instanceof ApiError && error.status < 500);

async function get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  }

  const suffix = query.size > 0 ? `?${query}` : "";
  const response = await fetch(`${API_URL}${path}${suffix}`);

  if (!response.ok) {
    throw new ApiError(path, response.status);
  }

  return response.json();
}

/** Every island ever revealed, in one payload — the frontend filters locally (RN11). */
export function getMap(locale: Locale) {
  return get<WikiMapItem[]>("/wiki/map", { locale });
}

export function getSagas(locale: Locale) {
  return get<WikiSaga[]>("/wiki/sagas", { locale });
}

export function getArcs(locale: Locale, sagaId?: number) {
  return get<WikiArc[]>("/wiki/arcs", { locale, sagaId });
}

/** Heavy content for one island at one arc. arcId is mandatory — RN08. */
export function getIslandDetails(slug: string, arcId: number, locale: Locale) {
  return get<IslandDetails>(`/wiki/islands/${slug}/details`, { arcId, locale });
}

/** Every CharacterVersion reached by arcId (RN09-style accumulation). arcId is mandatory — RN08. */
export function getCharacterDetails(slug: string, arcId: number, locale: Locale) {
  return get<CharacterDetails>(`/wiki/characters/${slug}/details`, { arcId, locale });
}
