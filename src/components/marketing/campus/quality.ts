/** Below this the engraved lines turn to mush. */
const LOWEST = 0.5;
/** Under 40 frames a second is felt while scrolling. */
const SLOW_FRAME = 1 / 40;
/** Under 20 frames a second, a still drawing is nicer than a moving one. */
const HOPELESS_FRAME = 1 / 20;
/** Even at the lowest setting, a quarter of the pixels, this could not reach 20. */
const NO_CHANCE_FRAME = HOPELESS_FRAME / (LOWEST * LOWEST);

/**
 * The share of full resolution to draw at next, from the average seconds per frame.
 * Null means this device should show the still drawing.
 */
export function nextQuality(quality: number, frame: number): number | null {
  if (frame <= SLOW_FRAME) return quality;
  if (frame > NO_CHANCE_FRAME) return null;
  if (quality <= LOWEST) return frame > HOPELESS_FRAME ? null : quality;
  // The time goes into pixels, so the side shrinks with the square root. One step is never too big.
  return Math.max(LOWEST, quality * Math.min(0.85, Math.max(0.6, Math.sqrt(1 / 60 / frame))));
}
