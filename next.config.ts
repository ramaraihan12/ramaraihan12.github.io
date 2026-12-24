import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages only serves files, so the whole site is exported to out/ at build time.
  output: "export",
  // There's no image server behind a static export. The one photo is already sized for the page.
  images: { unoptimized: true },
  // Always a string, so the measuring tools in world/index.ts drop out of a build that doesn't ask for them.
  env: { NEXT_PUBLIC_DBG: process.env.NEXT_PUBLIC_DBG ?? "" },
  agentRules: false,
};

export default nextConfig;
