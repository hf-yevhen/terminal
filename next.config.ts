import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // FIXTURES=1 (server) is mirrored for the browser bundle, which only sees NEXT_PUBLIC_* values
  env: {
    NEXT_PUBLIC_FIXTURES: process.env.FIXTURES === "1" ? "1" : "",
    NEXT_PUBLIC_FIXTURES_SPEED: process.env.FIXTURES_SPEED ?? "",
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Pin the root: a stray lockfile in a parent folder would otherwise be considered
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
