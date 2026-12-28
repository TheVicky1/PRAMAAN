"use client";

import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type PointerEvent } from "react";
import type { Design, Layer, PictureFacts } from "./design";
import { Picture } from "./Picture";
import { useScale } from "./ScaledPicture";
import type { Platform } from "@/lib/post/posts";
import { PLATFORM } from "./platforms";

interface Box { left: number; top: number; width: number; height: number }

/** Moving less than this is a tap, not a drag. */
const TAP = 4;

const layerNode = (frame: HTMLElement | null, id: string) => frame?.querySelector<HTMLElement>(`[data-layer="${id}"]`) ?? null;

/** The middle of a layer on the screen. */
const middleOf = (frame: HTMLElement | null, id: string) => {
  const { left, top, width, height } = layerNode(frame, id)?.getBoundingClientRect() ?? new DOMRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/** The picture, with every part of it movable by finger, mouse or arrow keys. */
export function PictureEditor({ design, facts, platform, selected, onSelect, onChange, onRemove }: {
  design: Design;
  facts: PictureFacts;
  platform: Platform;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Changes with the same group are undone together. */
  onChange: (layer: Layer, change: { x?: number; y?: number; size?: number }, group: string) => void;
  onRemove: (id: string) => void;
}) {
  const { width, height } = PLATFORM[platform];
  const frame = useRef<HTMLDivElement>(null);
  const scale = useScale(frame, width);
  const [box, setBox] = useState<Box | null>(null);
  const drag = useRef<{ layer: Layer; startX: number; startY: number; moved: boolean; group: string; reach?: number } | null>(null);
  const drags = useRef(0);

  // The outline is drawn beside the picture, never in it.
  useLayoutEffect(() => {
    const measure = () => {
      const node = selected ? layerNode(frame.current, selected) : null;
      if (!node) return setBox(null);
      const [inner, outer] = [node.getBoundingClientRect(), frame.current!.getBoundingClientRect()];
      const next = { left: inner.left - outer.left, top: inner.top - outer.top, width: inner.width, height: inner.height };
      setBox((old) => (old && (Object.keys(next) as (keyof Box)[]).every((key) => Math.abs(old[key] - next[key]) < 0.5) ? old : next));
    };
    measure();
    // A new typeface can arrive later and change the size of the text.
    let left = false;
    document.fonts.ready.then(() => { if (!left) measure(); }, () => undefined);
    return () => { left = true; };
  }, [selected, design, facts, scale, platform]);

  const begin = (event: PointerEvent, layer: Layer, resize: boolean) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const wasSelected = selected === layer.id;
    onSelect(layer.id);
    // On a phone the first tap picks it, so a swipe over the picture still scrolls the page.
    if (event.pointerType === "touch" && !wasSelected && !resize) return;
    const { x, y } = middleOf(frame.current, layer.id);
    drags.current += 1;
    drag.current = {
      layer, startX: event.clientX, startY: event.clientY, moved: false, group: `drag-${drags.current}`,
      ...(resize && { reach: Math.max(8, Math.hypot(event.clientX - x, event.clientY - y)) }),
    };
  };

  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  useEffect(() => {
    const move = (event: globalThis.PointerEvent) => {
      const now = drag.current;
      if (!now || !scale) return;
      const [dx, dy] = [event.clientX - now.startX, event.clientY - now.startY];
      if (!now.moved && Math.hypot(dx, dy) < TAP) return;
      now.moved = true;
      if (now.reach) {
        const { x, y } = middleOf(frame.current, now.layer.id);
        latest.current(now.layer, { size: now.layer.size * (Math.hypot(event.clientX - x, event.clientY - y) / now.reach) }, now.group);
      } else {
        latest.current(now.layer, { x: now.layer.x + (dx / scale / width) * 100, y: now.layer.y + (dy / scale / height) * 100 }, now.group);
      }
    };
    const end = () => { drag.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [scale, width, height]);

  const chosen = useRef<Layer | null>(null);
  const layerProps = (layer: Layer): HTMLAttributes<HTMLDivElement> => {
    if (layer.id === selected) chosen.current = layer;
    return {
      role: "button",
      tabIndex: 0,
      "aria-pressed": layer.id === selected,
      "aria-label": `${layer.name}${layer.text && layer.name !== `Sticker ${layer.text}` ? `: ${layer.text}` : ""}. Use the arrow keys to move it.`,
      className: "cursor-move select-none outline-offset-8 focus-visible:outline-[10px] focus-visible:outline-cobalt",
      onPointerDown: (event) => begin(event, layer, false),
      onFocus: (event) => { if (event.currentTarget.matches(":focus-visible")) onSelect(layer.id); },
      onKeyDown: (event) => {
        const far = event.shiftKey ? 5 : 1;
        const way = { ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] }[event.key];
        if (way) {
          event.preventDefault();
          onChange(layer, { x: layer.x + way[0], y: layer.y + way[1] }, `keys-${layer.id}`);
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(layer.id);
        } else if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          onRemove(layer.id);
        } else if (event.key === "Escape") onSelect(null);
      },
    };
  };

  return (
    <div
      ref={frame}
      role="group"
      aria-label="Your picture. Pick a part to move or change it."
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${width} / ${height}` }}
      onPointerDown={() => onSelect(null)}
    >
      {/* Only the picked part stops the page from scrolling under a finger. */}
      {selected && <style>{`[data-layer="${selected}"]{touch-action:none}`}</style>}
      <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0", visibility: scale ? "visible" : "hidden" }}>
        <Picture design={design} facts={facts} platform={platform} layerProps={layerProps} />
      </div>
      {box && (
        <div aria-hidden="true" className="pointer-events-none absolute border-2 border-dashed border-cobalt shadow-[0_0_0_1.5px_white]" style={box}>
          <span
            className="pointer-events-auto absolute -bottom-3.5 -right-3.5 size-7 cursor-nwse-resize touch-none rounded-full border-3 border-white bg-cobalt"
            onPointerDown={(event) => chosen.current && begin(event, chosen.current, true)}
          />
        </div>
      )}
    </div>
  );
}
