import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The restart e2e test runs a second dev server next to Playwright's own; each needs its own build folder
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
