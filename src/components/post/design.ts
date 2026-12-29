import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import { contrast, readableText } from "@/components/organiser/badge-colors";
import type { PublicEvent } from "@/lib/events/public-event";
import type { Platform, PostKind } from "@/lib/post/posts";
import { PLATFORM } from "./platforms";

export const TEMPLATES = [
  { id: "story", name: "Big words" },
  { id: "burst", name: "Rays" },
  { id: "bubble", name: "Chat" },
  { id: "note", name: "Note" },
  { id: "name", name: "Big name" },
  { id: "poster", name: "Poster" },
  { id: "badge", name: "Your badge" },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];

/** Each kind of post starts with its own look, so the four never look alike. */
export const FIRST_LOOK: Record<PostKind, TemplateId> = { story: "story", proud: "burst", funny: "bubble", thanks: "note", going: "name" };

export const FONTS = {
  painted: "Painted",
  clean: "Clean",
  wide: "Wide",
  book: "Book",
} as const;
export type FontId = keyof typeof FONTS;

export const STICKERS = ["See you there!", "Come and say hello!", "First time here!", "Team work!", "🎉", "🏆", "🚀", "💡", "🎤", "❤️"];

export interface Layer {
  id: string;
  kind: "text" | "badge" | "photo";
  /** What screen readers and the tools call it. */
  name: string;
  text: string;
  /** Where its middle is, in percent of the picture. */
  x: number;
  y: number;
  /** Letter height for text and width for the rest, in units. A picture is always at least 100 units wide. */
  size: number;
  /** Widest a line of text can get, in percent of the picture. */
  width: number;
  font: FontId;
  color: string;
  /** Colour of the strip behind a sticker. */
  strip?: string;
  align?: "left";
  turn?: number;
}

export type LayerChange = Partial<Pick<Layer, "x" | "y" | "size" | "text" | "font" | "color">> & { hidden?: boolean };

export interface Design {
  template: TemplateId;
  /** Null follows the event's colours. */
  background: string | null;
  /** What the person changed, on top of the template. */
  changes: Record<string, LayerChange>;
  added: Layer[];
  /** A data URL. The photo never leaves the phone. */
  photo: string | null;
}

export const newDesign = (template: TemplateId = "story"): Design => ({ template, background: null, changes: {}, added: [], photo: null });

export interface PictureFacts {
  event: PublicEvent;
  holder: BadgeHolder;
  /** The big words, and the short line under them. */
  headline: string;
  detail: string;
  /** Where people can make their own, such as "example.com/post". */
  site: string;
}

const INK = "#1b1642";
const CREAM = "#fff4d9";
const SIGNAL = "#ffc72c";
const PINK = "#f28fb0";

/**
 * Pixels in one unit. Every size in a design is in units, so the same design
 * fits a square, a tall and a full-screen picture.
 */
export const unitOf = (platform: Platform) => Math.min(PLATFORM[platform].width, PLATFORM[platform].height * 0.8) / 100;

export function backgroundOf(design: Design, event: PublicEvent): string {
  const { primaryColor, accentColor } = event.themeConfig;
  return design.background ?? { story: INK, burst: accentColor, bubble: PINK, badge: accentColor, name: primaryColor, poster: CREAM, note: primaryColor }[design.template];
}

const letters = (text: string) =>
  typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter().segment(text)].length : [...text].length;

/** Indian scripts need taller lines, and wider ones too. */
export const isIndian = (text: string) => /[\u0900-\u0d7f]/.test(text);

/** How wide a letter is next to its height. Tamil and Malayalam are the widest. */
const letterWidth = (text: string) => (/[\u0b80-\u0bff\u0d00-\u0d7f]/.test(text) ? 1.35 : /[\u0900-\u0d7f]/.test(text) ? 0.86 : 0.6);

/** The largest size at which the longest word fits the width and the text needs no more than `lines` lines. */
export function fitSize(text: string, largest: number, width: number, lines: number): number {
  const each = letterWidth(text);
  const longest = Math.max(1, ...text.split(/\s+/).map(letters));
  // Lines never break perfectly, so more than one line gets a little less room.
  const room = lines === 1 ? width : width * lines * 0.8;
  return Math.min(largest, width / (longest * each), room / (Math.max(1, letters(text)) * each));
}

/** How much taller each badge design is than the plain one, measured on the drawn badge. */
const EXTRA_HEIGHT: Partial<Record<string, number>> = {
  naam: 54, stub: 49, editorial: 59, kaarigari: 110, roleblock: 59, generative: 92, terminal: 68, diagonal: 28, pass: 31,
};

/** A badge grows with its text, so a wordy one is drawn narrower to stay inside `height` units. */
function badgeSize({ event, holder }: PictureFacts, largest: number, height: number): number {
  const linesOf = (text: string, perLine: number) => Math.ceil(Math.max(1, letters(text) * (letterWidth(text) / 0.6)) / perLine);
  const names = holder.fullNameNative.split(/\s+/).reduce((total, word) => total + linesOf(word, 14), 0);
  const { badgeStyle, partnerLogos, layout, hostName } = event.themeConfig;
  const added = Object.entries(layout ?? {}).filter(([id, item]) => id.startsWith("custom:") && !item.hidden);
  const extras = (EXTRA_HEIGHT[badgeStyle] ?? 0) + (partnerLogos?.length ? 52 : 0) + added.reduce((total, [, item]) => total + 12 + linesOf(item.text ?? "", 26) * 24, 0);
  const drawn = extras + 270 + (event.logoUrl ? 60 : 0) + (hostName ? 25 : 0) + linesOf(event.name, 20) * 30 + names * 32 + linesOf(holder.fullNameEn, 26) * 28 - 90;
  return Math.min(largest, (height / drawn) * 352);
}

/** The template's own layers, before the person changes anything. */
function templateLayers(design: Design, facts: PictureFacts): Layer[] {
  const { event, holder } = facts;
  const { primaryColor, accentColor } = event.themeConfig;
  const background = backgroundOf(design, event);
  const plain = readableText(background);
  const photo = Boolean(design.photo);
  const sameName = holder.fullNameEn === holder.fullNameNative;

  const text = (id: string, name: string, words: string, y: number, largest: number, lines: number, more: Partial<Layer> = {}): Layer[] => {
    const shown = design.changes[id]?.text ?? words;
    if (!shown.trim()) return [];
    const width = more.width ?? 86;
    return [{ id, kind: "text", name, text: words, x: 50, y, font: "clean", color: plain, ...more, width, size: fitSize(shown, largest, width, lines) }];
  };
  const face = (y: number, size: number, x = 50): Layer[] =>
    photo ? [{ id: "photo", kind: "photo", name: "Your photo", text: "", x, y, size, width: 100, font: "clean", color: plain }] : [];
  const headline = (y: number, largest: number, lines: number, more: Partial<Layer> = {}) => text("headline", "Headline", facts.headline, y, largest, lines, { font: "painted", ...more });
  const detail = (y: number, largest: number, more: Partial<Layer> = {}) => text("detail", "Short line", facts.detail, y, largest, 2, more);
  const english = (y: number, largest: number, more: Partial<Layer> = {}) => (sameName ? [] : text("english", "Name in English", holder.fullNameEn, y, largest, 1, more));
  const native = (y: number, largest: number, lines: number, more: Partial<Layer> = {}) => text("native", "Name", holder.fullNameNative, y, largest, lines, more);
  const title = (y: number, largest: number, more: Partial<Layer> = {}) => text("event", "Event name", event.name, y, largest, 2, { font: "painted", ...more });

  switch (design.template) {
    case "story": {
      const left = { align: "left", width: 84 } as const;
      // The event's colour, unless it would be hard to read here.
      const bright = [accentColor, primaryColor, SIGNAL].find((colour) => contrast(colour, background) >= 4.5) ?? plain;
      return [
        ...title(9, 5.4, { ...left, color: bright }),
        ...face(29, 32, 26),
        ...headline(photo ? 58 : 39, photo ? 11 : 16, photo ? 3 : 4, left),
        ...detail(photo ? 76.5 : 72.5, 5, { ...left, color: bright }),
        ...native(86.5, 6.4, 1, left),
        ...english(92, 4, left),
      ];
    }
    case "burst": {
      const onBand = { color: readableText(primaryColor) };
      return [
        ...title(9, 6),
        ...face(29, 32),
        ...headline(photo ? 53 : 37, photo ? 10 : 12.5, photo ? 2 : 4, { width: 84 }),
        ...detail(photo ? 65.5 : 65, 5.2, { width: 76 }),
        ...native(83, 9, 1, onBand),
        ...english(91, 4.6, onBand),
      ];
    }
    case "bubble":
      return [
        ...title(8.5, 5.4),
        ...headline(photo ? 32 : 37.5, photo ? 9 : 11, photo ? 3 : 4, { width: 74, color: INK }),
        ...detail(photo ? 51 : 61, 4.6, { width: 70, color: "#55506f" }),
        ...face(80, 26, 80),
        ...native(82, 9, 2, photo ? { width: 54, x: 36 } : {}),
        ...english(91, 4.6, photo ? { width: 54, x: 36 } : {}),
      ];
    case "badge":
      return [
        { id: "badge", kind: "badge", name: "Your badge", text: "", x: 50, y: photo ? 64 : 53, size: photo ? badgeSize(facts, 56, 54) : badgeSize(facts, 80, 74), width: 100, font: "clean", color: INK },
        ...face(28, 26),
        // Yellow would disappear on a yellow background.
        ...headline(9, 8, 2, { strip: contrast(background, SIGNAL) < 1.4 ? "#ffffff" : SIGNAL, color: INK, turn: -2, width: 80 }),
        ...detail(91, 5),
      ];
    case "name":
      return [
        ...title(photo ? 11 : 13.5, photo ? 6 : 7),
        ...face(32, 34),
        ...native(photo ? 56 : 36, photo ? 11 : 16, 2),
        ...english(photo ? 67 : 53, 6.4, {}),
        ...headline(photo ? 77 : 71, 8, 2, { strip: contrast(background, SIGNAL) < 1.4 ? "#ffffff" : SIGNAL, color: INK, turn: -2, width: 80 }),
        ...detail(88, 4.6),
      ];
    case "poster": {
      const onBlock = { color: readableText(primaryColor) };
      return [
        ...headline(photo ? 13 : 22, photo ? 10 : 15, photo ? 2 : 3),
        ...detail(photo ? 25 : 43, 4.8),
        ...face(44, 34),
        ...native(photo ? 70 : 67, photo ? 10 : 14, 2, onBlock),
        ...english(80, 6, onBlock),
        ...title(90, 5.4, onBlock),
      ];
    }
    case "note": {
      const written = { color: INK, align: "left", width: 72 } as const;
      return [
        ...headline(photo ? 49 : 32, photo ? 9 : 13, photo ? 2 : 4, written),
        ...detail(photo ? 61.5 : 56, 5, written),
        ...face(27, 28, 30),
        ...title(photo ? 70.5 : 68, 4.6, { ...written, color: "#55506f" }),
        ...native(80, 7.4, 1, { ...written, font: "painted" }),
        ...english(86.5, 4.2, written),
      ];
    }
  }
}

/** Everything on the picture, from back to front. */
export function layersOf(design: Design, facts: PictureFacts): Layer[] {
  return [...templateLayers(design, facts), ...design.added]
    .filter((layer) => !design.changes[layer.id]?.hidden)
    .map((layer) => {
      const change = { ...design.changes[layer.id] };
      delete change.hidden;
      return { ...layer, ...change };
    });
}

/** Smallest and largest size, in units. */
export const sizeRange = (kind: Layer["kind"]): [number, number] => (kind === "text" ? [2.5, 34] : [18, 110]);

const within = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));

export function changeLayer(design: Design, layer: Pick<Layer, "id" | "kind">, change: LayerChange): Design {
  const next = { ...change };
  if (next.x !== undefined) next.x = within(next.x, [2, 98]);
  if (next.y !== undefined) next.y = within(next.y, [2, 98]);
  if (next.size !== undefined) next.size = within(next.size, sizeRange(layer.kind));
  return { ...design, changes: { ...design.changes, [layer.id]: { ...design.changes[layer.id], ...next } } };
}

export function addLayer(design: Design, id: string, words: string, sticker: boolean): Design {
  // Each new one lands a little lower, so two never hide each other.
  const y = 24 + (design.added.length % 6) * 9;
  const emoji = /^\p{Extended_Pictographic}/u.test(words);
  const layer: Layer = {
    id, kind: "text", name: sticker ? `Sticker ${words}` : "Added text", text: words, x: 50, y, width: 80,
    size: emoji ? 16 : 7, font: sticker ? "painted" : "clean", color: INK,
    ...(sticker && !emoji ? { strip: "#ffffff", turn: 3 } : {}),
  };
  return { ...design, added: [...design.added, layer] };
}

export const removeLayer = (design: Design, id: string): Design =>
  id === "photo"
    ? { ...design, photo: null }
    : design.added.some((layer) => layer.id === id)
      ? { ...design, added: design.added.filter((layer) => layer.id !== id) }
      : { ...design, changes: { ...design.changes, [id]: { ...design.changes[id], hidden: true } } };

/** Keeps the words, stickers, photo and a colour the person chose, and puts everything where the new template wants it. */
export function switchTemplate(design: Design, template: TemplateId): Design {
  const changes: Design["changes"] = {};
  for (const [id, change] of Object.entries(design.changes)) {
    if (design.added.some((layer) => layer.id === id)) changes[id] = change;
    else if (change.text !== undefined) changes[id] = { text: change.text };
  }
  return { ...design, template, changes };
}

/** Every step can be undone. Changes with the same group, such as one drag, are one step. */
export interface History<T> {
  past: T[];
  now: T;
  group: string | null;
}

const MOST_STEPS = 50;

export const startHistory = <T>(now: T): History<T> => ({ past: [], now, group: null });

export function step<T>(history: History<T>, next: T, group: string | null = null): History<T> {
  if (group !== null && group === history.group) return { ...history, now: next };
  return { past: [...history.past, history.now].slice(-MOST_STEPS), now: next, group };
}

export function undo<T>(history: History<T>): History<T> {
  const last = history.past.at(-1);
  return last ? { past: history.past.slice(0, -1), now: last, group: null } : history;
}
