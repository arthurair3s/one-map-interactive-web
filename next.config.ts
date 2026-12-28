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

const nextConfig: NextConfig = {
  // Docker build needs the minimal .next/standalone bundle — see Dockerfile.
  output: "standalone",
  env: { NEXT_PUBLIC_MODELS_VERSION: modelsVersion() },
  async headers() {
    return [
      {
        source: "/models/:file*",
        has: [{ type: "query", key: "v" }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
