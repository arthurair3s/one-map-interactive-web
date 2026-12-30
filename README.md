# One Piece Interactive Map — Web

Next.js + React Three Fiber frontend for the [One Piece Interactive Map](../docs/project_overview.md) project: the interactive 3D map and content pages, consuming the [`one-map-interactive-api`](../one-map-interactive-api) backend.

**Live**: [one-map-interactive-web.vercel.app](https://one-map-interactive-web.vercel.app)
**API reference (Scalar)**: [api-production-15b3.up.railway.app/scalar/v1](https://api-production-15b3.up.railway.app/scalar/v1)

For the full scope, routing strategy and component structure, see [`frontend-planning.md`](../docs/frontend-planning.md). For exact component tokens/variants, see [`design-system.md`](../docs/design-system.md).

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- React Three Fiber + drei + Three.js (WebGL)
- TanStack Query (server-state cache for the map and detail panels)
- Embla Carousel (character and version carousels)

## Status

Live in production on Vercel. Renders the interactive 3D map (`MapCanvas`) directly from the API with low-poly `.glb` models in two layers (meshopt basic + Draco detailed), an arc-by-arc anti-spoiler timeline and cloud cover, search and camera flight, 3-level URL-driven modals over the live map (island › characters › versions), `en`/`pt` i18n, light/dark themes, SEO/sitemap, and automated performance guards (`npm run check:performance` on `prebuild`). East Blue and Twin Capes are live; Paradise islands are being added incrementally.

## Prerequisites

- [Node.js](https://nodejs.org/) 20+
- The API running — see `one-map-interactive-api/README.md` (`docker compose up -d --build` from the repo root)

## Running locally

```bash
cp .env.example .env.local   # points at the local API by default
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Alternatively, `docker compose up -d --build` from the wrapper repo root
(`one-map-interactive/`) builds and runs the whole stack (postgres + api + this app) at
once via the `Dockerfile` in this repo. That container is a production-style build with no
hot reload, though — for active development, `npm run dev` above is still the way to go.

## Environment variables

| Variable               | Description                                    |
| ----------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_API_URL`   | Base URL of the backend API (`/api/v1`), used by the browser — baked into the client bundle at build time |
| `API_URL`               | Server-only override for this app's own SSR fetches (`generateMetadata`); only needed when the server runs inside Docker, where it can't reach the API at `localhost` — see the wrapper repo's `docker-compose.yml` |

See `.env.example` for the local-dev and production (Railway) values.

## Tests

```bash
npm test          # unit tests (Vitest)
npm run test:e2e  # in a browser (Playwright), over the real API — see playwright.config.ts for what it needs
```

`.github/workflows/tests.yml` runs them on every push to `main` and on every pull request:

- **Lint and unit tests**
- **End to end** — the production build, over the API that's on the `main` of its repository, with its seed.

Vercel builds every push to `main`, but only puts it online after these pass: both are picked in the project's **Deployment Checks** ([docs](https://vercel.com/docs/deployment-checks)). On `main` a third job, **Sync models to Cloudflare R2**, sends the models that changed once those two pass: pick it there too, or the site may go online before its models do. To send all of them again, run the workflow *Sync 3D models to R2* by hand. They're picked by name, so renaming one means picking it again, or nothing would hold a bad version back. In a hurry, **Force Promote** on the deployment skips them.

## Project structure

```
src/
├── app/                 # routes (App Router)
├── components/
│   ├── map/             # MapCanvas, MapScene — the R3F scene
│   ├── island/          # the island's screens, over the map
│   ├── character/       # a character's screen
│   ├── shared/          # what more than one screen uses: Modal, Carousel, badges
│   └── ui/              # controls over the map: search, timeline, zoom, settings
├── hooks/               # useWikiMap, etc. — TanStack Query hooks, map camera and state
├── i18n/                # locales and their dictionaries
├── lib/                 # small helpers with no React in them
├── services/            # thin fetch wrappers over the API (adapter pattern)
└── types/               # TypeScript mirrors of the backend DTOs
```
