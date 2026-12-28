import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 90 keeps the engraved lines in the marketing drawings crisp.
  // Resizing a picture is slow on a small server, so each size is kept for a month.
  images: { qualities: [75, 90], minimumCacheTTL: 31 * 24 * 60 * 60 },
  // Next.js serves public files with max-age=0. A replaced file can take a day to show.
  headers: async () => [
    { source: "/:folder(art|yatra)/:file+", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
  serverExternalPackages: ["pg"],
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
