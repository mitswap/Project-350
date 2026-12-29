import type { NextConfig } from "next";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from "next/constants";
import { parseEnv } from "./src/lib/env";

const PAGE_EXTENSIONS = ["tsx", "ts"];

const nextConfig: NextConfig = {
  pageExtensions: PAGE_EXTENSIONS,
  cacheComponents: true,
  partialPrefetching: true,
  // Loaded by unpdf at run time; it contains compiled code.
  serverExternalPackages: ["@napi-rs/canvas"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  // Stop a deployment with missing settings before it can go live.
  if (phase === PHASE_PRODUCTION_BUILD) parseEnv(process.env);
  // "page.dev.tsx" is a page only under "next dev", never in the deployed app.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return { ...nextConfig, pageExtensions: ["dev.tsx", ...PAGE_EXTENSIONS] };
  }
  return nextConfig;
}
