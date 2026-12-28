import { X_LIMIT, lengthOnX } from "@/components/card/captions";
import type { Platform } from "@/lib/post/posts";

interface PlatformInfo {
  name: string;
  /** Picture size in pixels. */
  width: number;
  height: number;
  /** How many letters show before "more" hides the rest. */
  folds: number;
  /** Most letters a caption can have, without the link. */
  limit: number;
}

export const PLATFORM: Record<Platform, PlatformInfo> = {
  linkedin: { name: "LinkedIn", width: 1080, height: 1350, folds: 140, limit: 2900 },
  // The size of a WhatsApp Status, which fills the phone.
  whatsapp: { name: "WhatsApp", width: 1080, height: 1920, folds: 700, limit: 4000 },
  x: { name: "X", width: 1080, height: 1080, folds: X_LIMIT, limit: X_LIMIT },
  instagram: { name: "Instagram", width: 1080, height: 1350, folds: 125, limit: 2200 },
};

export const lettersOver = (platform: Platform, caption: string) => Math.max(0, lengthOnX(caption) - PLATFORM[platform].limit);

/** What gets copied or shared. Links in an Instagram caption can't be tapped, so it has none. */
export const postText = (platform: Platform, caption: string, link: string) =>
  platform === "instagram" ? caption.trim() : `${caption.trim()}\n${link}`;

/** Opens the platform with as much filled in as it allows. None of them takes a picture this way. */
export function openLink(platform: Platform, caption: string, link: string): string {
  const text = encodeURIComponent(postText(platform, caption, link));
  switch (platform) {
    // LinkedIn does not promise to keep the text, so the caption is always copied too.
    case "linkedin": return `https://www.linkedin.com/feed/?shareActive=true&text=${text}`;
    case "whatsapp": return `https://wa.me/?text=${text}`;
    case "x": return `https://x.com/intent/post?text=${encodeURIComponent(caption.trim())}&url=${encodeURIComponent(link)}`;
    case "instagram": return "https://www.instagram.com/";
  }
}
