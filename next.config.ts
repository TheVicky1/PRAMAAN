import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 90 keeps the engraved lines in the marketing drawings crisp.
  images: { qualities: [75, 90] },
  serverExternalPackages: ["pg"],
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
