import type { MetadataRoute } from "next";

/** The pages anyone can open without a link from an organiser. */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://getpramaan.onrender.com";
  return ["/", "/app", "/post", "/yatra", "/agnipariksha", "/agnipariksha/submit"].map((path) => ({ url: new URL(path, site).toString() }));
}
