import type { NextConfig } from "next";

// NEXT_PUBLIC_DEMO=1 builds a static, server-free demo copy (scripts/build-demo.sh).
const nextConfig: NextConfig =
  process.env.NEXT_PUBLIC_DEMO === "1" ? { output: "export", images: { unoptimized: true } } : {};

export default nextConfig;
