import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker build needs the minimal .next/standalone bundle — see Dockerfile.
  output: "standalone",
};

export default nextConfig;
