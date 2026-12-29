import type { Metadata } from "next";

const title = "PRAMAAN: posts and event badges made by talking";
const description = "Say your name in your own Indian language and get an event badge in two scripts, with a QR code anyone can check.";
const site = process.env.NEXT_PUBLIC_APP_URL?.trim();

/** What a browser tab and a pasted link show, unless a page says otherwise. */
export const siteMetadata: Metadata = {
  title,
  description,
  // Without it a pasted link has no picture. Pages with their own picture replace this one.
  ...(site && { metadataBase: new URL(site) }),
  openGraph: {
    title, description, type: "website", siteName: "PRAMAAN",
    images: [{ url: "/art/share.jpg", width: 1200, height: 630, alt: "Two bags with badges on them, waiting in a queue" }],
  },
  twitter: { card: "summary_large_image" },
};
