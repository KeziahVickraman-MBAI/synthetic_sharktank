import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  devIndicators: false, // no Next.js badge on screen (it never ships in production builds anyway)
  // Prompts and config are read from disk at runtime; make sure Vercel bundles them.
  outputFileTracingIncludes: {
    "/api/**": ["./prompts/**/*", "./config/**/*"],
    // The Plan stage renders its diagrams with the vendored Archify renderers (Node scripts).
    "/api/tank/plan": ["./vendor/archify/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
