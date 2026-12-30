import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";

const MODELS = "public/models";

/** A fingerprint of every 3D model. It goes in their URLs (src/lib/assets.ts), so a browser can keep them
 *  for good and still get the new ones as soon as one changes. Only for production: in dev the models are
 *  replaced under a running server, and a kept copy would be the old one. */
function modelsVersion() {
  if (process.env.NODE_ENV !== "production") return "";

  const hash = createHash("sha256");
  for (const file of readdirSync(MODELS).sort()) hash.update(file).update(readFileSync(`${MODELS}/${file}`));
  return hash.digest("hex").slice(0, 10);
}

/** The origin of an address from the environment, for the content policy. Nothing for an empty or relative
 *  value (this site's own, already allowed) or for one that isn't a web address. */
function originOf(value: string | undefined) {
  try {
    const { protocol, origin } = new URL(value ?? "");
    return protocol === "http:" || protocol === "https:" ? origin : null;
  } catch {
    return null;
  }
}

/** Enforced: the browser blocks whatever these directives don't allow. */
function contentSecurityPolicy() {
  const origins = [process.env.NEXT_PUBLIC_API_URL, process.env.NEXT_PUBLIC_ASSET_BASE_URL].map(originOf);
  const connect = new Set(["'self'", ...origins.filter((origin) => origin !== null), "blob:", "data:"]);

  // React dev tooling / Fast Refresh needs 'unsafe-eval' in development only; production never emits it.
  const scriptSrc =
    process.env.NODE_ENV === "development"
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'"
      : "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'";

  return [
    "default-src 'self'",
    scriptSrc,
    "worker-src 'self' blob:",
    `connect-src ${[...connect].join(" ")}`,
    "img-src 'self' data: blob: https:",
    "style-src 'self' 'unsafe-inline'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const nextConfig: NextConfig = {
  // Docker build needs the minimal .next/standalone bundle — see Dockerfile.
  output: "standalone",
  poweredByHeader: false,
  env: { NEXT_PUBLIC_MODELS_VERSION: modelsVersion() },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
        ],
      },
      {
        source: "/models/:file*",
        has: [{ type: "query", key: "v" }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
