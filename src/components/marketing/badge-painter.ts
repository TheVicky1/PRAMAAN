// Draws the badge face onto a 2D canvas. The browser shapes Indic text
// correctly on a canvas, which WebGL text renderers do not, so the 3D badge
// uses this canvas as its texture.

import { EVENT_NAME, ISSUER, type SampleHolder } from "./content";

export const BADGE_W = 640;
export const BADGE_H = 900;

export const INK = "#1c1a5c";
export const MARIGOLD = "#f5a800";
export const KUMKUM = "#c8102e";
export const PAPER = "#fbfcfd";
export const GRAPHITE = "#24262b";
const MUTED = "#5d6273";

// -1 is the finished badge shown in the hero. 0 to 5 follow the walkthrough.
export type Phase = -1 | 0 | 1 | 2 | 3 | 4 | 5;

export interface BadgeFonts {
  latin: string;
  native: string;
}

export interface BadgeState {
  phase: Phase;
  holder: SampleHolder;
  fonts: BadgeFonts;
  // Seconds, drives the waveform in phase 1.
  time: number;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, max: number, start: number) {
  let size = start;
  do {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= max) break;
    size -= 2;
  } while (size > 20);
  return size;
}

// Fine concentric linework behind the header, the kind printed on
// certificates. Decorative only.
function linework(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.13)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(BADGE_W * 0.82, 40, 60 + i * 22, 30 + i * 13, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function header(ctx: CanvasRenderingContext2D, fonts: BadgeFonts, role: string) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, BADGE_W, 250);
  linework(ctx);

  // Lanyard slot.
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  roundedRect(ctx, BADGE_W / 2 - 58, 36, 116, 22, 11);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `600 40px ${fonts.latin}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(EVENT_NAME, 48, 150);

  ctx.fillStyle = MARIGOLD;
  roundedRect(ctx, 48, 178, ctx.measureText(role).width * 0.62 + 44, 44, 22);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `600 24px ${fonts.latin}`;
  ctx.fillText(role, 70, 209);
}

function placeholderLines(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = "#c5c9d6";
  ctx.lineWidth = 3;
  const rows: Array<[number, number]> = [
    [330, 420],
    [410, 330],
    [500, 260],
  ];
  for (const [y, w] of rows) {
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(48 + w, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = MUTED;
  ctx.font = `400 22px sans-serif`;
}

function waveform(ctx: CanvasRenderingContext2D, time: number) {
  const bars = 44;
  const left = 48;
  const width = BADGE_W - 96;
  const mid = 390;
  for (let i = 0; i < bars; i++) {
    const x = left + (i / (bars - 1)) * width;
    const envelope = Math.sin((i / (bars - 1)) * Math.PI);
    const wobble =
      Math.sin(time * 5.1 + i * 0.55) * 0.5 +
      Math.sin(time * 8.3 + i * 1.7) * 0.3 +
      Math.sin(time * 2.2 + i * 0.21) * 0.2;
    const h = 10 + Math.abs(wobble) * 120 * envelope;
    ctx.fillStyle = i % 5 === 0 ? MARIGOLD : INK;
    roundedRect(ctx, x - 3.5, mid - h / 2, 7, h, 3.5);
    ctx.fill();
  }
}

function nameBlock(ctx: CanvasRenderingContext2D, s: BadgeState) {
  const { holder, fonts } = s;
  ctx.fillStyle = GRAPHITE;
  const nativeSize = fitText(ctx, holder.nameNative, fonts.native, 600, BADGE_W - 96, 68);
  ctx.fillText(holder.nameNative, 48, 350);
  ctx.fillStyle = INK;
  fitText(ctx, holder.nameEn, fonts.latin, 500, BADGE_W - 96, 40);
  ctx.fillText(holder.nameEn, 48, 350 + Math.max(48, nativeSize * 0.78));

  ctx.fillStyle = MUTED;
  ctx.font = `500 32px ${fonts.latin}`;
  ctx.fillText(holder.college, 48, 510);
}

function speaker(ctx: CanvasRenderingContext2D) {
  const x = BADGE_W - 100;
  const y = 478;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 14, y);
  ctx.lineTo(x + 30, y - 14);
  ctx.lineTo(x + 30, y + 30);
  ctx.lineTo(x + 14, y + 16);
  ctx.lineTo(x, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = MARIGOLD;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(x + 30, y + 8, 14 + i * 12, -0.9, 0.9);
    ctx.stroke();
  }
}

// The organiser's approval, drawn as a plain outlined tag. It is kept flat
// and rectangular on purpose so it cannot be mistaken for an official seal.
function approvedTag(ctx: CanvasRenderingContext2D, fonts: BadgeFonts) {
  const w = 240;
  const h = 92;
  const x = BADGE_W - 48 - w;
  const y = 640;
  ctx.save();
  ctx.strokeStyle = KUMKUM;
  ctx.fillStyle = KUMKUM;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 4;
  roundedRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `700 34px ${fonts.latin}`;
  ctx.fillText("Approved", x + w / 2, y + 46);
  ctx.font = `500 17px ${fonts.latin}`;
  ctx.fillText("checked by organiser", x + w / 2, y + 74);
  ctx.restore();
}

// A QR-shaped pattern for the picture. It is not scannable; real cards get a
// real QR from the card renderer.
function qrPicture(ctx: CanvasRenderingContext2D) {
  const size = 21;
  const cell = 9;
  const ox = 48;
  const oy = 640;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(ox - 10, oy - 10, size * cell + 20, size * cell + 20);
  ctx.fillStyle = GRAPHITE;
  const finder = (fx: number, fy: number) => {
    ctx.fillRect(ox + fx * cell, oy + fy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ox + (fx + 1) * cell, oy + (fy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = GRAPHITE;
    ctx.fillRect(ox + (fx + 2) * cell, oy + (fy + 2) * cell, 3 * cell, 3 * cell);
  };
  let seed = 7;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const inFinder = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
      if (!inFinder && seed % 100 < 46) ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }
  finder(0, 0);
  finder(14, 0);
  finder(0, 14);
}

function footer(ctx: CanvasRenderingContext2D, fonts: BadgeFonts) {
  ctx.fillStyle = MUTED;
  ctx.font = `500 23px ${fonts.latin}`;
  ctx.fillText(ISSUER, 48, BADGE_H - 36);
}

export function paintBadgeFront(ctx: CanvasRenderingContext2D, s: BadgeState) {
  const { phase, fonts, holder } = s;
  ctx.clearRect(0, 0, BADGE_W, BADGE_H);
  ctx.save();
  roundedRect(ctx, 0, 0, BADGE_W, BADGE_H, 44);
  ctx.clip();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, BADGE_W, BADGE_H);
  ctx.textAlign = "left";
  header(ctx, fonts, holder.role);

  if (phase === 0) placeholderLines(ctx);
  if (phase === 1) waveform(ctx, s.time);
  if (phase === -1 || phase >= 2) nameBlock(ctx, s);
  if (phase === 2) speaker(ctx);
  if (phase === -1 || phase >= 3) approvedTag(ctx, fonts);
  if (phase === -1 || phase >= 4) qrPicture(ctx);
  footer(ctx, fonts);
  ctx.restore();
}

// Back of the badge: the share image. No QR and no id number, by design.
// The issuer line stays, as it does on every card.
export function paintBadgeBack(ctx: CanvasRenderingContext2D, s: BadgeState) {
  const { fonts, holder } = s;
  ctx.clearRect(0, 0, BADGE_W, BADGE_H);
  ctx.save();
  roundedRect(ctx, 0, 0, BADGE_W, BADGE_H, 44);
  ctx.clip();
  ctx.fillStyle = MARIGOLD;
  ctx.fillRect(0, 0, BADGE_W, BADGE_H);
  ctx.fillStyle = INK;
  ctx.fillRect(0, BADGE_H - 300, BADGE_W, 300);

  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `500 30px ${fonts.latin}`;
  ctx.fillText(`I\u2019m at ${EVENT_NAME}`, 48, 130);
  fitText(ctx, holder.nameNative, fonts.native, 700, BADGE_W - 96, 92);
  ctx.fillText(holder.nameNative, 48, 330);
  fitText(ctx, holder.nameEn, fonts.latin, 500, BADGE_W - 96, 44);
  ctx.fillText(holder.nameEn, 48, 400);
  ctx.font = `400 28px ${fonts.latin}`;
  ctx.fillText(`${holder.role}, ${holder.college}`, 48, 452);

  ctx.fillStyle = "#ffffff";
  ctx.font = `500 30px ${fonts.latin}`;
  ctx.fillText("#HackSangam2026", 48, BADGE_H - 190);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = `400 22px ${fonts.latin}`;
  ctx.fillText("Share image. No QR, no id number.", 48, BADGE_H - 140);
  ctx.font = `500 23px ${fonts.latin}`;
  ctx.fillText(ISSUER, 48, BADGE_H - 36);
  ctx.restore();
}
