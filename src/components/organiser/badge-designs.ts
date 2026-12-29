import type { EventThemeConfig, LanguageCode } from "@/types/pramaan";

export type BadgeLook = Pick<EventThemeConfig, "primaryColor" | "accentColor" | "badgeStyle">;

export interface BadgeDesign extends BadgeLook {
  id: string;
  name: string;
  /** Script on the thumbnail, so the picker shows the range of languages. */
  sample: LanguageCode;
}

export const BADGE_DESIGNS: readonly BadgeDesign[] = [
  { id: "naam", name: "Naam", badgeStyle: "naam", primaryColor: "#d41960", accentColor: "#ffffff", sample: "hi-IN" },
  { id: "stub", name: "Stub", badgeStyle: "stub", primaryColor: "#18181b", accentColor: "#ffb800", sample: "hi-IN" },
  { id: "editorial", name: "Editorial", badgeStyle: "editorial", primaryColor: "#1d2d8f", accentColor: "#c4b5fd", sample: "ta-IN" },
  { id: "kaarigari", name: "Kaarigari", badgeStyle: "kaarigari", primaryColor: "#6b1829", accentColor: "#e8a838", sample: "mr-IN" },
  { id: "roleblock", name: "Roleblock", badgeStyle: "roleblock", primaryColor: "#0a7d4c", accentColor: "#18181b", sample: "bn-IN" },
  { id: "generative", name: "Generative", badgeStyle: "generative", primaryColor: "#2541d8", accentColor: "#f96b38", sample: "gu-IN" },
  { id: "terminal", name: "Terminal", badgeStyle: "terminal", primaryColor: "#0f0e13", accentColor: "#f59e0b", sample: "te-IN" },
  { id: "sticker", name: "Sticker", badgeStyle: "sticker", primaryColor: "#b8a4fc", accentColor: "#10b981", sample: "kn-IN" },
  { id: "diagonal", name: "Diagonal", badgeStyle: "diagonal", primaryColor: "#c93412", accentColor: "#24349e", sample: "pa-IN" },
  { id: "pass", name: "Pass", badgeStyle: "pass", primaryColor: "#161224", accentColor: "#f45ca8", sample: "ml-IN" },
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
