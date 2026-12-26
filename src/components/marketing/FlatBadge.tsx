"use client";

// The badge as a plain 2D canvas. Shown before the 3D scene is ready, and on
// its own when WebGL is unavailable or the visitor prefers reduced motion.

import { useEffect, useRef } from "react";
import { BADGE_H, BADGE_W, paintBadgeFront, type BadgeFonts, type Phase } from "./badge-painter";
import type { SampleHolder } from "./content";

interface Props {
  phase: Phase;
  holder: SampleHolder;
  fonts: BadgeFonts;
  className?: string;
}

export default function FlatBadge({ phase, holder, fonts, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      const ctx = ref.current?.getContext("2d");
      if (ctx && !cancelled) paintBadgeFront(ctx, { phase, holder, fonts, time: 0.6 });
    };
    paint();
    Promise.all([
      document.fonts.load(`600 40px ${fonts.latin}`, "Aa"),
      document.fonts.load(`600 40px ${fonts.native}`, holder.nameNative),
    ]).then(paint, paint);
    return () => {
      cancelled = true;
    };
  }, [phase, holder, fonts]);

  return (
    <canvas
      ref={ref}
      width={BADGE_W}
      height={BADGE_H}
      className={className}
      role="img"
      aria-label={`Sample badge for ${holder.nameEn}, ${holder.role}, with the name also written in ${holder.language}`}
    />
  );
}
