import type { Metadata } from "next";
import { StudioPage } from "@/components/post/StudioPage";
import { loadPublicEvent } from "@/lib/events/public-event";
import { siteOrigin } from "@/lib/events/site-origin";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

const title = "Talk for 20 seconds. Get a post you’re proud of.";
const description = "Say what you did at your event, in your own language. Get finished posts for LinkedIn, WhatsApp, X and Instagram.";

export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();
  return {
    title: "Post studio | PRAMAAN",
    description,
    openGraph: {
      title, description, type: "website", siteName: "PRAMAAN", url: new URL("/post", origin),
      images: [{ url: new URL("/art/share.jpg", origin), width: 1200, height: 630, alt: "Two bags with badges on them, waiting in a queue" }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/** Open to anyone. `event` comes from an event page, and `badge` from an approved badge. */
export default async function PostStudioPage({ searchParams }: { searchParams: Promise<{ event?: string | string[]; badge?: string | string[]; say?: string | string[]; put?: string | string[] }> }) {
  const { event, badge, say, put } = await searchParams;
  const known = typeof event === "string" ? await loadPublicEvent(event).catch(() => null) : null;
  const badgeId = typeof badge === "string" && isValidUuid(badge) ? badge : null;
  // A new badge or event starts a new visit, even without a page load.
  return <StudioPage key={badgeId ?? known?.id ?? "own"} event={known} badgeId={badgeId} say={say === "going" || say === "been" ? say : null} put={put === "1"} origin={await siteOrigin()} />;
}
