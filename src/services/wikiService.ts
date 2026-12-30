import type { Locale } from "@/i18n/config";
import type { CharacterDetails, IslandDetails, WikiArc, WikiMapItem } from "@/types/wiki";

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

// Without a limit, an API that accepts the connection and never answers leaves the server render
// (generateMetadata, sitemap) hanging for as long as the platform lets it.
const TIMEOUT_MS = 8_000;
// The server's copy of an answer. Without it, every crawler and link preview asks the API again, all from
// the same address, and runs into its per-IP limit.
const SERVER_REVALIDATE_SECONDS = 300;
const MAX_RETRIES = 2;
const FIRST_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 15_000;

class ApiError extends Error {
  constructor(path: string, readonly status: number, readonly retryAfterSeconds?: number) {
    super(`GET ${path} failed with ${status}`);
  }
}

/** `Retry-After` comes as whole seconds or as an HTTP date. Anything else, or a date gone by, says nothing. */
function parseRetryAfter(header: string | null) {
  const value = header?.trim();
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  // An HTTP date starts with the weekday. Date.parse alone would also take "-5" or "1.5" for a date.
  if (!/^[a-z]{3}/i.test(value)) return undefined;

  // The oldest of the three date formats names no zone, and is GMT like the others.
  const seconds = Math.ceil((Date.parse(value.endsWith("GMT") ? value : `${value} GMT`) - Date.now()) / 1000);
  return seconds >= 0 ? seconds : undefined;
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/** Whether to ask again after a failure. Not on a 4xx: the API would say the same of what isn't there or of
 *  a wrong question, and asking a 429 again is what it asked not to be done. */
export const worthRetrying = (failures: number, error: unknown) =>
  failures < MAX_RETRIES && !(error instanceof ApiError && error.status >= 400 && error.status < 500);

/** How long to wait before asking again; `attempt` starts at 0. A 503 that says when to come back is taken
 *  at its word, up to a limit. Otherwise the wait doubles, spread out so readers don't all return at once. */
export function retryDelayMs(attempt: number, error: unknown) {
  if (error instanceof ApiError && error.status === 503 && error.retryAfterSeconds !== undefined) {
    return Math.min(error.retryAfterSeconds * 1000, MAX_RETRY_DELAY_MS);
  }

  const backoff = Math.min(FIRST_RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
  return backoff / 2 + Math.random() * (backoff / 2);
}

async function get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  }

  const suffix = query.size > 0 ? `?${query}` : "";
  const init: RequestInit = { signal: AbortSignal.timeout(TIMEOUT_MS) };

  if (typeof window === "undefined") {
    init.next = { revalidate: SERVER_REVALIDATE_SECONDS };
  }

  const response = await fetch(`${API_URL}${path}${suffix}`, init);

  if (!response.ok) {
    throw new ApiError(path, response.status, parseRetryAfter(response.headers.get("Retry-After")));
  }

  return response.json();
}

/** Every island ever revealed, in one payload — the frontend filters locally (RN11). */
export function getMap(locale: Locale) {
  return get<WikiMapItem[]>("/wiki/map", { locale });
}

export function getArcs(locale: Locale) {
  return get<WikiArc[]>("/wiki/arcs", { locale });
}

/** What the API's slugs look like. They come here from the address bar, and go into the path of a request. */
const isValidSlug = (slug: string) => slug.length <= 128 && /^[a-z0-9-]+$/.test(slug);

/** One thing by its slug. What can't be a slug isn't there, and the API isn't asked. */
async function getBySlug<T>(kind: "islands" | "characters", slug: string, params: { arcId: number; locale: Locale }) {
  const path = `/wiki/${kind}/${encodeURIComponent(slug)}/details`;
  if (!isValidSlug(slug)) throw new ApiError(path, 404);

  return get<T>(path, params);
}

/** Heavy content for one island at one arc. arcId is mandatory — RN08. */
export function getIslandDetails(slug: string, arcId: number, locale: Locale) {
  return getBySlug<IslandDetails>("islands", slug, { arcId, locale });
}

/** Every CharacterVersion reached by arcId (RN09-style accumulation). arcId is mandatory — RN08. */
export function getCharacterDetails(slug: string, arcId: number, locale: Locale) {
  return getBySlug<CharacterDetails>("characters", slug, { arcId, locale });
}
