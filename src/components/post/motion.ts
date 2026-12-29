// The moving post: about ten seconds, made from the person's own posters and
// words. Any moment can be drawn from its time alone, so the preview and the
// saved video are always the same.

import type { TemplateId } from "./design";

export const FRAMES_PER_SECOND = 30;

/** The person's own poster fills the picture first, so the cover is a complete post. */
const SHRINK = [0.25, 0.6] as const;
const FIRST_TURN = 0.6;
const TURN_EVERY = 0.46;
const TURN = 0.36;
const PULL_BACK = [2.6, 3.5] as const;
const OPEN = [4.1, 4.6] as const;
/** How long each card is shown: the event, the big words, the short line. */
const CARD_SECONDS = [1.2, 1.8, 1.6];
const LEAVE = 0.4;
const TITLE_SECONDS = 2.2;

const HERO = 0.7;
const CELL = 0.225;
const PITCH = 0.255;
const CARD = 0.82;

/** Six posters, and the wall has each one in two frames. */
export const POSTERS = 6;
export const WALL_LOOKS = POSTERS * 2;
const LAST_POSTER = 4;

export interface Shown {
  kind: "poster" | "wall" | "card";
  index: number;
  /** Its middle, where 0 to 1 is the picture. */
  x: number;
  y: number;
  /** 1 is as wide as the picture. */
  width: number;
  /** Turned like a door, in radians. 0 faces the viewer. */
  turn: number;
  tilt: number;
}

export interface Moment {
  /** From back to front. */
  shown: Shown[];
  /** How far the name and the line under it have come in at the end, 0 to 1. */
  title: [number, number];
}

/**
 * The designs in the video, the person's own first. Never a badge the person
 * did not choose themselves, because only an approved badge may be shown.
 */
export function posterTemplates(own: TemplateId): TemplateId[] {
  const others = (["burst", "bubble", "name", "note", "poster", "story"] as const).filter((id) => id !== own);
  return [own, ...others].slice(0, POSTERS);
}

const cardsEnd = (cards: number) => CARD_SECONDS.slice(0, cards).reduce((total, seconds) => total + seconds, OPEN[1]);

/** How long the video is, in seconds. A post without a short line has one card less. */
export const secondsFor = (cards: number) => Math.round((cardsEnd(cards) + LEAVE + TITLE_SECONDS) * FRAMES_PER_SECOND) / FRAMES_PER_SECOND;

/** When each card turns to the front, and when the name comes in at the end. */
export const newThings = (cards: number) => [...Array.from({ length: cards }, (_, card) => CARD_SECONDS.slice(0, card).reduce((total, seconds) => total + seconds, OPEN[1])), cardsEnd(cards) + LEAVE];

/** Starts and stops gently. */
function eased(time: number, from: number, to: number): number {
  const part = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return part * part * part * (part * (part * 6 - 15) + 10);
}

/** Starts fast and settles. */
const settled = (time: number, from: number, to: number) => 1 - (1 - Math.min(1, Math.max(0, (time - from) / (to - from)))) ** 4;
const between = (from: number, to: number, part: number) => from + (to - from) * part;

/** A turn from one thing to the next. Half way round, the next one shows. */
const half = (part: number) => (part < 0.5 ? { next: 0, turn: part * Math.PI } : { next: 1, turn: (part - 1) * Math.PI || 0 });

/** Nothing on the screen is ever completely still. */
const sway = (time: number, seed: number) => Math.sin(time * 1.5 + seed) * 0.012;

const ROWS = [-3, -2, -1, 0, 1, 2, 3];
const COLUMNS = [-3, -2, -1, 0, 1, 2, 3];
const WALL = ROWS.flatMap((row) => COLUMNS.map((column) => ({ row, column })))
  .filter(({ row, column }) => row || column)
  .map(({ row, column }) => ({ row, column, index: (((column + row * 5 + 26) % WALL_LOOKS) + WALL_LOOKS) % WALL_LOOKS, tilt: (((column * 7 + row * 3 + 50) % 5) - 2) * 0.016 }));
/** The camera looks at the wall from a little to the side. */
const LEAN = -0.1;

/** Everything in the picture at `time` seconds. */
export function moment(time: number, cards: number): Moment {
  const none: [number, number] = [0, 0];
  if (time < PULL_BACK[0]) {
    let index = 0;
    let turn = 0;
    for (let at = 0; at < LAST_POSTER; at += 1) {
      const start = FIRST_TURN + at * TURN_EVERY;
      if (time < start) break;
      const flip = half(eased(time, start, start + TURN));
      index = at + flip.next;
      turn = flip.turn;
    }
    const shrunk = eased(time, ...SHRINK);
    return { shown: [{ kind: "poster", index, x: 0.5, y: 0.5, width: between(1, HERO, shrunk), turn, tilt: shrunk * (index % 2 ? 0.035 : -0.035) + shrunk * sway(time, index) }], title: none };
  }

  const back = eased(time, ...PULL_BACK);
  const open = settled(time, ...OPEN);
  const end = cardsEnd(cards);
  const leave = eased(time, end, end + LEAVE);
  // Slowly further back while the wall is up, so it never stands still.
  const zoom = between(HERO / CELL, 1, back) * (1 - 0.05 * Math.min(1, Math.max(0, time - PULL_BACK[1])));
  const lean = LEAN * back * (1 - open);
  const [sine, cosine] = [Math.sin(lean), Math.cos(lean)];

  const shown = WALL.flatMap(({ row, column, index, tilt }): Shown[] => {
    const near = Math.abs(row) <= 1 && Math.abs(column) <= 1;
    // The nearest ones make a ring around the cards, and the rest fly out.
    const [toX, toY] = near ? [column * (row ? 0.34 : 0.56), row * 0.39] : [column * 0.9, row * 0.9];
    const out = open + leave * 1.6;
    const x = between(column * PITCH * zoom, toX, open) * (1 + leave * 1.6);
    const y = between(row * PITCH * zoom, toY, open) * (1 + leave * 1.6);
    const width = between(CELL * zoom, near ? 0.25 : CELL, open);
    const place = { x: 0.5 + x * cosine - y * sine, y: 0.5 + x * sine + y * cosine };
    if (out > 0.98 && !near) return [];
    if (Math.abs(place.x - 0.5) > 0.5 + width || Math.abs(place.y - 0.5) > 0.5 + width) return [];
    return [{ kind: "wall", index, ...place, width, turn: 0, tilt: lean + tilt * (1 + open * 3) + sway(time, index) * open }];
  });

  const middle = { x: 0.5, y: 0.5 };
  if (time < OPEN[0]) {
    shown.push({ kind: "poster", index: LAST_POSTER, ...middle, width: CELL * zoom, turn: 0, tilt: lean + between(-0.035, 0, back) });
    return { shown, title: none };
  }
  const opening = half(eased(time, ...OPEN));
  let front: Pick<Shown, "kind" | "index" | "turn"> = opening.next ? { kind: "card", index: 0, turn: opening.turn } : { kind: "poster", index: LAST_POSTER, turn: opening.turn };
  let start = OPEN[1];
  for (let card = 1; card < cards; card += 1) {
    start += CARD_SECONDS[card - 1];
    if (time < start - TURN / 2) break;
    const flip = half(eased(time, start - TURN / 2, start + TURN / 2));
    front = { kind: "card", index: card - 1 + flip.next, turn: flip.turn };
  }
  if (leave < 1) {
    shown.push({ ...front, ...middle, width: between(CELL * zoom, CARD, open) * (1 - leave), tilt: sway(time, 1) * 1.6 + leave * 0.3 });
  }
  const titleAt = end + LEAVE * 0.7;
  return { shown: leave < 1 ? shown : [], title: [settled(time, titleAt, titleAt + 0.6), settled(time, titleAt + 0.25, titleAt + 0.85)] };
}

type Size = { width: number; height: number };

/** A poster or a card with its frame and shadow, painted once. */
export interface Sprite {
  canvas: HTMLCanvasElement;
  /** The canvas has room for the shadow, so it is this much wider than the card. */
  room: number;
}

/** Everything the video is drawn from. */
export interface Reel {
  /** The person's own poster without a frame, for the first moment. */
  cover: HTMLCanvasElement;
  posters: Sprite[];
  wall: Sprite[];
  cards: Sprite[];
  title: HTMLCanvasElement;
  /** Two or three colours for the soft light behind everything. */
  light: string[];
}

const ROOM = 0.14;

/** Paints a frame, rounded corners and a shadow around a picture. */
export function sprite(picture: HTMLCanvasElement, width: number, frame: string, edge: number): Sprite {
  const height = (width * picture.height) / picture.width;
  const canvas = document.createElement("canvas");
  const side = width * ROOM;
  canvas.width = Math.round(width + side * 2);
  canvas.height = Math.round(height + side * 2);
  const pen = canvas.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.translate(side, side);
  pen.shadowColor = "rgba(27, 22, 66, 0.34)";
  pen.shadowBlur = width * 0.06;
  pen.shadowOffsetY = width * 0.03;
  pen.fillStyle = frame;
  pen.beginPath();
  pen.roundRect(0, 0, width, height, width * 0.05);
  pen.fill();
  pen.shadowColor = "transparent";
  const inset = width * edge;
  pen.beginPath();
  pen.roundRect(inset, inset, width - inset * 2, height - inset * 2, width * (edge ? 0.02 : 0.05));
  pen.clip();
  pen.drawImage(picture, inset, inset, width - inset * 2, height - inset * 2);
  return { canvas, room: 1 + ROOM * 2 };
}

/** How far the viewer is from a turning card, in card widths. Nearer looks deeper. */
const DISTANCE = 2.2;
const STRIPS = 48;
/** How many moments are mixed into one frame while a card turns fast. */
const BLUR = 6;

function drawSprite(pen: CanvasRenderingContext2D, size: Size, { canvas, room }: Sprite, one: Shown): void {
  const width = one.width * size.width * room;
  const height = (width * canvas.height) / canvas.width;
  pen.save();
  pen.translate(one.x * size.width, one.y * size.height);
  pen.rotate(one.tilt);
  if (!one.turn) {
    pen.drawImage(canvas, -width / 2, -height / 2, width, height);
  } else {
    // A canvas can't draw a picture in depth, so it is drawn in thin upright strips.
    const [sine, cosine] = [Math.sin(one.turn), Math.cos(one.turn)];
    const seen = (x: number) => {
      const scale = (DISTANCE * width) / (DISTANCE * width + x * sine);
      return { x: x * cosine * scale, scale };
    };
    for (let strip = 0; strip < STRIPS; strip += 1) {
      const [from, to] = [seen((strip / STRIPS - 0.5) * width), seen(((strip + 1) / STRIPS - 0.5) * width)];
      const tall = height * ((from.scale + to.scale) / 2);
      pen.drawImage(canvas, (strip * canvas.width) / STRIPS, 0, canvas.width / STRIPS, canvas.height, from.x, -tall / 2, to.x - from.x + 0.6, tall);
    }
  }
  pen.restore();
}

/** Soft colour that drifts slowly, like light through cloth. */
function drawLight(pen: CanvasRenderingContext2D, { width, height }: Size, light: string[], time: number): void {
  pen.fillStyle = "#fffaf0";
  pen.fillRect(0, 0, width, height);
  light.forEach((colour, at) => {
    const angle = time * 0.45 + (at * Math.PI * 2) / light.length;
    const [x, y] = [width * (0.5 + 0.5 * Math.cos(angle)), height * (0.5 + 0.5 * Math.sin(angle))];
    const glow = pen.createRadialGradient(x, y, 0, x, y, Math.max(width, height) * 0.62);
    glow.addColorStop(0, `${colour}73`);
    glow.addColorStop(0.5, `${colour}2e`);
    glow.addColorStop(1, `${colour}00`);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);
  });
}

/** The name is in the upper part of the title picture, and the event in the rest. */
export const TITLE_SPLIT = 0.6;

function drawTitle(pen: CanvasRenderingContext2D, { width, height }: Size, title: HTMLCanvasElement, parts: [number, number]): void {
  pen.save();
  // The title is dark on white. Multiplied, the white disappears.
  pen.globalCompositeOperation = "multiply";
  [[0, TITLE_SPLIT], [TITLE_SPLIT, 1]].forEach(([from, to], at) => {
    if (!parts[at]) return;
    pen.globalAlpha = parts[at];
    pen.drawImage(title, 0, title.height * from, title.width, title.height * (to - from), 0, height * from + (1 - parts[at]) * height * 0.06, width, height * (to - from));
  });
  pen.restore();
}

const spares: HTMLCanvasElement[] = [];

/** An empty canvas that is used again for every frame. */
function spare(at: number, { width, height }: Size): CanvasRenderingContext2D {
  const canvas = (spares[at] ??= document.createElement("canvas"));
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d")!;
  pen.globalCompositeOperation = "source-over";
  pen.clearRect(0, 0, width, height);
  return pen;
}

/** Draws the video at `time` seconds, at any size. */
export function drawFrame(pen: CanvasRenderingContext2D, size: Size, reel: Reel, time: number): void {
  pen.imageSmoothingQuality = "high";
  const { shown, title } = moment(time, reel.cards.length);
  if (shown[0]?.width === 1) return void pen.drawImage(reel.cover, 0, 0, size.width, size.height);
  drawLight(pen, size, reel.light, time);
  const picture = ({ kind, index }: Shown) => ({ poster: reel.posters, wall: reel.wall, card: reel.cards })[kind][index];
  for (const one of shown) {
    if (Math.abs(one.turn) < 0.02) {
      drawSprite(pen, size, picture(one), one);
      continue;
    }
    // A fast turn is drawn a few times, a moment apart, and mixed. That is the blur a camera would see.
    const mixed = spare(0, size);
    mixed.globalCompositeOperation = "lighter";
    mixed.globalAlpha = 1 / BLUR;
    for (let sample = 0; sample < BLUR; sample += 1) {
      const then = moment(time - (sample * 0.6) / (BLUR * FRAMES_PER_SECOND), reel.cards.length).shown.at(-1)!;
      // Drawn alone first, because the strips lie over each other a little and would be added twice.
      const alone = spare(1, size);
      drawSprite(alone, size, picture(then), then);
      mixed.drawImage(alone.canvas, 0, 0);
    }
    pen.drawImage(mixed.canvas, 0, 0);
  }
  if (title[0]) drawTitle(pen, size, reel.title, title);
}
