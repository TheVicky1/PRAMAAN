"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Platform } from "@/lib/post/posts";
import type { Design, PictureFacts } from "./design";
import { Picture } from "./Picture";
import { PLATFORM } from "./platforms";

/** How much smaller than `width` the frame is on this screen. 0 until it is measured. */
export function useScale(frame: RefObject<HTMLElement | null>, width: number): number {
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setScale(frame.current!.clientWidth / width);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(frame.current!);
    return () => watch.disconnect();
  }, [frame, width]);
  return scale;
}

/** The picture, as wide as the space it is in. */
export function ScaledPicture({ design, facts, platform }: { design: Design; facts: PictureFacts; platform: Platform }) {
  const { width, height } = PLATFORM[platform];
  const frame = useRef<HTMLDivElement>(null);
  const scale = useScale(frame, width);
  return (
    <div ref={frame} className="w-full overflow-hidden" style={{ aspectRatio: `${width} / ${height}` }}>
      <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0", visibility: scale ? "visible" : "hidden" }}>
        <Picture design={design} facts={facts} platform={platform} />
      </div>
    </div>
  );
}
