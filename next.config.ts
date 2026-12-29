import path from "node:path";
import type { NextConfig } from "next";

// No page here is shown inside another site, so framing is refused outright.
// Only frame-ancestors is set: a full policy could block the microphone, WebGL and fonts.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // 90 keeps the engraved lines in the marketing drawings crisp.
  // Resizing a picture is slow on a small server, so each size is kept for a month.
  images: { qualities: [75, 90], minimumCacheTTL: 31 * 24 * 60 * 60 },
  // Next.js serves public files with max-age=0. A replaced file can take a day to show.
  headers: async () => [
    { source: "/:path*", headers: SECURITY_HEADERS },
    { source: "/:folder(art|yatra)/:file+", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
  serverExternalPackages: ["pg"],
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
