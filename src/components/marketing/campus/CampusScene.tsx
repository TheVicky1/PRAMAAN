"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { SceneName } from "./engine";

const STILLS: Record<SceneName, { src: string; height: number; alt: string }> = {
  day: {
    src: "/art/campus-day.webp",
    height: 1152,
    alt: "Engraved drawing of a hackathon registration counter on a modern Indian university campus, with lanyards, name badges, a microphone and a laptop under an event truss, between a glass classroom wing, a brick auditorium, a computing tower and a bicycle under a tree",
  },
  night: {
    src: "/art/campus-closing.webp",
    height: 1037,
    alt: "Engraved drawing of the campus on the last night of the hackathon: an open-air stage with a screen reading see you again, empty chairs with lanyards left on them, a chai kiosk, string lights and laptops on concrete steps",
  },
};

/** Set once a scene was too slow here, so the other one does not try as well. */
let tooSlow = false;

/**
 * The engraved campus, drawn live in 3D. The nearest [data-campus-track] ancestor supplies
 * the scroll that moves the camera. A still shows with reduced motion, without WebGL, and on
 * devices that are too slow for it.
 */
export function CampusScene({ scene }: { scene: SceneName }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"waiting" | "live" | "still">("waiting");
  const still = STILLS[scene];

  useEffect(() => {
    const canvas = canvasRef.current;
    const track = canvas?.closest<HTMLElement>("[data-campus-track]");
    if (!canvas || !track) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState("still");
      return;
    }
    const controller = new AbortController();
    const showStill = () => {
      if (!controller.signal.aborted) setState("still");
    };
    // The footer's campus is only fetched once the visitor is getting close to it.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        if (tooSlow) return showStill();
        const onSlow = () => {
          tooSlow = true;
          showStill();
        };
        import("./engine")
          .then(({ startCampus }) => startCampus(canvas, track, scene, { onReady: () => setState("live"), onLost: showStill, onSlow }, controller.signal))
          .catch(showStill);
      },
      { rootMargin: "150% 0px" }
    );
    near.observe(canvas);
    return () => {
      near.disconnect();
      controller.abort();
    };
  }, [scene]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <canvas ref={canvasRef} role="img" aria-label={still.alt} hidden={state === "still"} data-state={state} className="block size-full opacity-0 data-[state=live]:opacity-100" />
      {state === "still" && (
        <Image
          src={still.src}
          alt={still.alt}
          width={2880}
          height={still.height}
          sizes="(min-width: 1024px) 100vw, 250vw"
          quality={90}
          className="absolute bottom-0 left-1/2 w-[250vw] max-w-none -translate-x-1/2 sm:w-[165vw] lg:w-full"
        />
      )}
    </div>
  );
}
