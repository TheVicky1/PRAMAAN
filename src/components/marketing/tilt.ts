import type { PointerEvent } from "react";

/** Spread onto a section so any `.tilt` element inside it turns towards the pointer. */
export const tiltHandlers = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--tilt-x", String(((event.clientX - box.left) / box.width) * 2 - 1));
    event.currentTarget.style.setProperty("--tilt-y", String(((event.clientY - box.top) / box.height) * 2 - 1));
  },
  onPointerLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.setProperty("--tilt-x", "0");
    event.currentTarget.style.setProperty("--tilt-y", "0");
  },
};
