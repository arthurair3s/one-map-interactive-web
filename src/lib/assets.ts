const ASSET_BASE_URL = (process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? "").replace(/\/+$/, "");

/** Changes whenever a model does (next.config.ts). Empty in dev, where nothing is kept by the browser. */
const MODELS_VERSION = process.env.NEXT_PUBLIC_MODELS_VERSION ?? "";

/** Single place where an asset path becomes a URL, so moving from public/ to a CDN is an
 *  env var and not a hunt through the code (frontend-planning.md §7.1). */
export const getAssetUrl = (path: string) => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${ASSET_BASE_URL}${normalizedPath}${MODELS_VERSION ? `?v=${MODELS_VERSION}` : ""}`;
};

/** Every model ships with a basic twin next to it, written by the same export
 *  (3d/scripts/export.py in the docs repo): foosha-village.glb → foosha-village-low.glb. */
export const getBasicModelPath = (path: string) => path.replace(/\.glb$/, "-low.glb");
