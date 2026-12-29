import type { BadgeLayout } from "@/types/pramaan";

/** Parts every badge must show: who it belongs to and who issued it. */
export const ALWAYS_SHOWN = ["name", "issuer"] as const;

export const isAlwaysShown = (id: string) => (ALWAYS_SHOWN as readonly string[]).includes(id);

/**
 * A badge layout that can't hide the name or the issuer, and can't put other
 * words in place of "Issued by". Used when a theme is saved and again when a
 * badge is drawn, so themes saved before this check are covered too.
 */
export function safeLayout(layout: BadgeLayout): BadgeLayout {
  const safe: BadgeLayout = { ...layout };
  for (const id of ALWAYS_SHOWN) {
    const item = safe[id];
    if (!item) continue;
    const kept = { ...item };
    delete kept.hidden;
    if (id === "issuer") delete kept.text;
    safe[id] = kept;
  }
  return safe;
}

/** Every word an organiser typed onto the badge, for the government ID check. */
export function layoutTexts(layout: BadgeLayout | undefined): string[] {
  return Object.values(layout ?? {}).flatMap((item) => (item.text ? [item.text] : []));
}
