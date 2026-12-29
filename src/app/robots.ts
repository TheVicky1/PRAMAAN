import type { MetadataRoute } from "next";

/** Everything here is public. What is private needs a link or a login anyway. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" } };
}
