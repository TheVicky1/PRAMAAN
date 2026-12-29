import type { EventThemeConfig, LanguageCode } from "@/types/pramaan";

export type BadgeLook = Pick<EventThemeConfig, "primaryColor" | "accentColor" | "badgeStyle">;

export interface BadgeDesign extends BadgeLook {
  id: string;
  name: string;
  /** Script on the thumbnail, so the picker shows the range of languages. */
  sample: LanguageCode;
}

export const BADGE_DESIGNS: readonly BadgeDesign[] = [
  { id: "marigold", name: "Marigold weave", badgeStyle: "woven", primaryColor: "#ffc72c", accentColor: "#b8321a", sample: "hi-IN" },
  { id: "peacock", name: "Peacock arch", badgeStyle: "arch", primaryColor: "#0b6f67", accentColor: "#ffc72c", sample: "ta-IN" },
  { id: "midnight", name: "Midnight", badgeStyle: "bold", primaryColor: "#1b1642", accentColor: "#ffc72c", sample: "bn-IN" },
  { id: "maroon", name: "Maroon and gold", badgeStyle: "classic", primaryColor: "#7a1f2b", accentColor: "#d9a520", sample: "ml-IN" },
  { id: "rani", name: "Rani pink arch", badgeStyle: "arch", primaryColor: "#b3195e", accentColor: "#ffb3c7", sample: "gu-IN" },
  { id: "cobalt", name: "Cobalt band", badgeStyle: "modern", primaryColor: "#1d4ed8", accentColor: "#f59e0b", sample: "te-IN" },
  { id: "leaf", name: "Leaf stripe", badgeStyle: "minimal", primaryColor: "#2f7d32", accentColor: "#f2a900", sample: "pa-IN" },
  { id: "terracotta", name: "Terracotta weave", badgeStyle: "woven", primaryColor: "#a63a22", accentColor: "#ffd98a", sample: "kn-IN" },
];

/** Details an organiser can switch on. Everything else can be typed in. */
export const COMMON_FIELDS = ["college", "role", "department", "year", "city", "team", "company"] as const;

/** Name takes the sixth place the events API allows. */
export const MAX_DETAILS = 5;

export const isNameField = (field: string) => /^(full |participant |holder )?name$/i.test(field.trim());

export const fieldLabel = (field: string) => {
  const words = field.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * A card's details in the order the event shows them on the badge. The database
 * keeps them in its own order, so every list has to sort them again.
 */
export function detailsInOrder(fields: Record<string, string>, order: readonly string[]): [field: string, value: string][] {
  const place = (field: string) => {
    const at = order.findIndex((wanted) => wanted.toLowerCase() === field.toLowerCase());
    return at < 0 ? order.length : at;
  };
  return Object.entries(fields)
    .filter(([field, value]) => value && !isNameField(field))
    .sort(([a], [b]) => place(a) - place(b));
}

/** Why a detail can't be added, or null when it can. */
export function whyNotAdded(details: string[], field: string): string | null {
  const clean = field.replace(/\s+/g, " ").trim();
  if (isNameField(clean)) return "Their name is always shown, so it does not need adding.";
  const same = details.find((detail) => detail.toLowerCase() === clean.toLowerCase());
  return same ? `${fieldLabel(same)} is already chosen.` : null;
}

/** Adds a detail once, whatever its capitals, and never more than fit on a badge. */
export function addDetail(details: string[], field: string): string[] {
  const clean = field.replace(/\s+/g, " ").trim();
  const known = COMMON_FIELDS.find((common) => common === clean.toLowerCase());
  if (!clean || isNameField(clean) || details.length >= MAX_DETAILS) return details;
  if (details.some((detail) => detail.toLowerCase() === clean.toLowerCase())) return details;
  return [...details, known ?? clean];
}
