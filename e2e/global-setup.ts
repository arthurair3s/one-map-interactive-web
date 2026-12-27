import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

// The specs assert on seeded content (Shells Town / Roronoa Zoro), so an API that is down,
// or something else answering on its port, would only surface as minutes of unrelated
// "element not found" failures. Check for that content once and stop the run instead.
const SEED_CHECK_PATH = "/wiki/islands/shells-town/details?arcId=1";

export default async function globalSetup() {
  const apiUrl = readApiUrl();
  if (!apiUrl) {
    throw new Error("E2E stopped: NEXT_PUBLIC_API_URL is not set. Copy .env.example to .env.local.");
  }

  const url = `${apiUrl}${SEED_CHECK_PATH}`;
  const problem = await findProblem(url);
  if (problem) {
    throw new Error(
      [
        `E2E stopped before running any test: ${problem}`,
        `  Checked: ${url}`,
        "  Start the real API from the one-map-interactive folder: docker compose up -d postgres api",
        "  If it is already up, see what owns that port: ss -ltnp",
      ].join("\n"),
    );
  }
}

// Same source the browser bundle gets its URL from; shell variables win, as they do in Next.
export function readApiUrl(): string | undefined {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  const envFile = resolve(__dirname, "../.env.local");
  return existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")).NEXT_PUBLIC_API_URL : undefined;
}

async function findProblem(url: string): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    return "the API is not responding.";
  }
  if (!response.ok) return `the API answered ${response.status} for Shells Town.`;

  const island = await response.json().catch(() => null);
  const characters: unknown = island?.characters;
  const hasZoro = Array.isArray(characters) && characters.some((character) => character?.slug === "zoro");
  return hasZoro ? null : "the API is responding, but without the seeded data (Roronoa Zoro in Shells Town).";
}
