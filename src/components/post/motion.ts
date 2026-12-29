// The moving post: a little over three seconds, made from the person's own
// posters. Any moment can be drawn from its time alone, so the preview and the
// saved video are always the same.

import type { TemplateId } from "./design";

/** Several guides give three seconds as the shortest video LinkedIn and Instagram take. */
export const SECONDS = 3.2;
export const FRAMES_PER_SECOND = 30;

const SHRINK = [0.1, 0.3] as const;
const TURNS = [[0.3, 0.6], [0.65, 0.95]] as const;
const PULL_BACK = [1, 1.7] as const;
const COME_FORWARD = [1.7, 2.2] as const;

const HELD = 0.8;
const LAST = 0.86;
/** How wide a poster on the wall is, and how far apart two are. */
const CELL = 0.3;
const PITCH = 0.34;

export interface Card {
  /** Which poster shows: 0 is the person's own, 3 is the last one. */
  poster: number;
  /** Its middle, where 0 to 1 is the picture. */
  x: number;
  y: number;
  /** 1 is as wide as the picture. A card has the picture's shape. */
  width: number;
  /** Turned like a door, in radians. 0 faces the viewer. */
  turn: number;
  tilt: number;
}

/**
 * The designs in the video: the person's own, two more, and the one with the
 * big name to end on. Never a badge the person did not choose themselves,
 * because only an approved badge may be shown.
 */
export function posterTemplates(own: TemplateId): TemplateId[] {
  const last: TemplateId = own === "name" ? "poster" : "name";
  const others = (["story", "burst", "bubble", "note", "poster"] as const).filter((id) => id !== own && id !== last);
  return [own, others[0], others[1], last];
}

/** Starts and stops gently. */
function eased(time: number, [from, to]: readonly [number, number]): number {
  const part = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return part * part * part * (part * (part * 6 - 15) + 10);
}

/** A card turning from one poster to the next. Half way round, the next one shows. */
const turning = (part: number, from: number, to: number) =>
  part < 0.5 ? { poster: from, turn: part * Math.PI } : { poster: to, turn: (part - 1) * Math.PI || 0 };

/** The other places on the wall, around the middle one. */
const WALL = [-1, 1].map((row) => ({ column: 0, row }))
  .concat([-1, 1].flatMap((column) => [-1.5, -0.5, 0.5, 1.5].map((row) => ({ column, row }))))
  .map((place, index) => ({ ...place, poster: index % 3, tilt: ((index * 3) % 5 - 2) * 0.012 }));

/** Everything in the picture at `time` seconds, from back to front. */
export function moment(time: number): { cards: Card[] } {
  const middle = { x: 0.5, y: 0.5, tilt: 0 };
  if (time < PULL_BACK[0]) {
    const [first, second] = TURNS.map((turn) => eased(time, turn));
    const face = second > 0 ? turning(second, 1, 2) : turning(first, 0, 1);
    return { cards: [{ ...face, ...middle, width: 1 - (1 - HELD) * eased(time, SHRINK) }] };
  }
  const forward = eased(time, COME_FORWARD);
  const front: Card = { ...turning(forward, 2, 3), ...middle, width: CELL + (LAST - CELL) * forward };
  if (forward === 1) return { cards: [front] };

  // The camera pulls back: the wall gets smaller until three posters fit across.
  const zoom = HELD / CELL + (1 - HELD / CELL) * eased(time, PULL_BACK);
  if (forward === 0) front.width = CELL * zoom;
  const aside = forward * 0.75;
  const wall = WALL.map(({ column, row, poster, tilt }) => ({
    poster,
    x: 0.5 + column * (PITCH * zoom + aside),
    y: 0.5 + row * PITCH * zoom + (column === 0 ? Math.sign(row) * aside : 0),
    width: CELL * zoom,
    turn: 0,
    tilt,
  }));
  return { cards: [...wall, front] };
}

export interface Colours {
  wall: string;
  weave: string;
}

const INK = [0x1b, 0x16, 0x42];

/** The event's colour made dark, so every poster stands out on it. */
export function wallColour(colour: string): string {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)?.slice(1).map((part) => parseInt(part, 16)) ?? INK;
  return `#${parts.map((part, at) => Math.round(part * 0.4 + INK[at] * 0.6).toString(16).padStart(2, "0")).join("")}`;
}

type Size = { width: number; height: number };
type Point = [number, number];

const EDGE = "#fff4d9";
/** Uneven corners, like the hand-drawn boxes on the website. */
const CORNERS = [0.09, 0.035, 0.08, 0.04];
/** How far the viewer is from a turning card, in card widths. Nearer looks deeper. */
const DISTANCE = 2.4;
const STRIPS = 40;
/** How many moments are mixed into one frame while a card turns fast. */
const BLUR = 8;

function shape(pen: CanvasRenderingContext2D, corners: Point[], width: number, inset = 1): void {
  const points = corners.map(([x, y]): Point => [x * inset, y * inset]);
  const [start, end] = [points[0], points[3]];
  pen.beginPath();
  pen.moveTo((start[0] + end[0]) / 2, (start[1] + end[1]) / 2);
  points.forEach(([x, y], at) => {
    const next = points[(at + 1) % 4];
    pen.arcTo(x, y, next[0], next[1], width * CORNERS[at] * inset);
  });
  pen.closePath();
}

function drawCard(pen: CanvasRenderingContext2D, size: Size, poster: HTMLCanvasElement, card: Card): void {
  if (card.width >= 1 && !card.turn) {
    pen.drawImage(poster, 0, 0, size.width, size.height);
    return;
  }
  const [width, height] = [card.width * size.width, card.width * size.height];
  const [sine, cosine] = [Math.sin(card.turn), Math.cos(card.turn)];
  /** Where a point `x` from the card's middle lands, and how large it looks there. */
  const seen = (x: number) => {
    const scale = (DISTANCE * width) / (DISTANCE * width + x * sine);
    return { x: x * cosine * scale, scale };
  };
  const [left, right] = [seen(-width / 2), seen(width / 2)];
  const corners: Point[] = [
    [left.x, (-height / 2) * left.scale], [right.x, (-height / 2) * right.scale],
    [right.x, (height / 2) * right.scale], [left.x, (height / 2) * left.scale],
  ];
  const inset = 1 - 0.024;

  pen.save();
  pen.translate(card.x * size.width, card.y * size.height);
  pen.rotate(card.tilt);
  pen.shadowColor = "rgba(0, 0, 0, 0.4)";
  pen.shadowBlur = width * 0.06;
  pen.shadowOffsetY = width * 0.025;
  pen.fillStyle = EDGE;
  shape(pen, corners, width);
  pen.fill();
  pen.shadowColor = "transparent";
  shape(pen, corners, width, inset);
  pen.clip();
  if (!card.turn) {
    pen.drawImage(poster, (-width / 2) * inset, (-height / 2) * inset, width * inset, height * inset);
  } else {
    // A canvas can't draw a picture in depth, so the poster is drawn in thin upright strips.
    for (let strip = 0; strip < STRIPS; strip += 1) {
      const [from, to] = [seen((strip / STRIPS - 0.5) * width * inset), seen(((strip + 1) / STRIPS - 0.5) * width * inset)];
      const tall = height * inset * ((from.scale + to.scale) / 2);
      pen.drawImage(poster, (strip * poster.width) / STRIPS, 0, poster.width / STRIPS, poster.height, from.x, -tall / 2, to.x - from.x + 0.6, tall);
    }
    // A card turned away from the light is darker.
    pen.fillStyle = `rgba(0, 0, 0, ${(0.4 * Math.abs(sine)).toFixed(3)})`;
    pen.fillRect(-width, -height, width * 2, height * 2);
  }
  pen.restore();
}

/** The woven border from the website, along the top and the bottom. */
function drawWall(pen: CanvasRenderingContext2D, { width, height }: Size, colours: Colours): void {
  pen.fillStyle = colours.wall;
  pen.fillRect(0, 0, width, height);
  const tooth = width / 18;
  const tall = Math.min(width, height * 0.8) * 0.04;
  pen.fillStyle = colours.weave;
  pen.beginPath();
  for (let at = 0; at < 18; at += 1) {
    for (const [edge, point] of [[0, tall], [height, height - tall]]) {
      pen.moveTo(at * tooth, edge);
      pen.lineTo((at + 0.5) * tooth, point);
      pen.lineTo((at + 1) * tooth, edge);
      pen.closePath();
    }
  }
  pen.fill();
}

function paint(pen: CanvasRenderingContext2D, size: Size, posters: HTMLCanvasElement[], colours: Colours, time: number): void {
  const { cards } = moment(time);
  if (cards[0].width < 1 || cards[0].turn) drawWall(pen, size, colours);
  for (const card of cards) drawCard(pen, size, posters[card.poster], card);
}

let spare: HTMLCanvasElement | undefined;

/**
 * Draws the video at `time` seconds, at any size.
 * @param posters four pictures of the same shape, in the order of `posterTemplates`
 */
export function drawFrame(pen: CanvasRenderingContext2D, size: Size, posters: HTMLCanvasElement[], colours: Colours, time: number): void {
  pen.imageSmoothingQuality = "high";
  if (!moment(time).cards.some(({ turn }) => Math.abs(turn) > 0.02)) return paint(pen, size, posters, colours, time);

  // A fast turn is drawn a few times, a moment apart, and mixed. That is the blur a camera would see.
  spare ??= document.createElement("canvas");
  if (spare.width !== size.width || spare.height !== size.height) Object.assign(spare, size);
  const other = spare.getContext("2d");
  if (!other) return paint(pen, size, posters, colours, time);
  other.imageSmoothingQuality = "high";
  for (let sample = 0; sample < BLUR; sample += 1) {
    paint(other, size, posters, colours, time - (sample * 0.5) / (BLUR * FRAMES_PER_SECOND));
    pen.globalAlpha = 1 / (sample + 1);
    pen.drawImage(spare, 0, 0);
  }
  pen.globalAlpha = 1;
}
