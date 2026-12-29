"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fileName, takePicture } from "@/components/card/export";
import { FOCUS } from "@/components/organiser/ui";
import type { Platform } from "@/lib/post/posts";
import { switchTemplate, type Design, type PictureFacts } from "./design";
import { FRAMES_PER_SECOND, SECONDS, drawFrame, posterTemplates, wallColour } from "./motion";
import { Picture } from "./Picture";
import { PLATFORM } from "./platforms";
import { ScaledPicture } from "./ScaledPicture";
import { makeMovingVideo } from "./video";

/** The preview stays on the last card this long before it starts again. */
const REST = 1.2;

/**
 * The post as a short video. It plays here, and is made into a file on the
 * person's own device. `onVideo` gets "making", then the file, or null when
 * this browser can't make one.
 */
export function MovingPost({ design, facts, platform, onVideo }: {
  design: Design;
  facts: PictureFacts;
  platform: Platform;
  onVideo: (video: File | "making" | null) => void;
}) {
  const shape = PLATFORM[platform];
  const pictures = useRef<(HTMLDivElement | null)[]>([]);
  const screen = useRef<HTMLCanvasElement>(null);
  const [posters, setPosters] = useState<{ key: string; canvases: HTMLCanvasElement[] } | null>(null);
  const [calm, setCalm] = useState(false);
  const [plays, setPlays] = useState(0);

  // The same words, colours and photo in the other designs.
  const designs = useMemo(() => posterTemplates(design.template).map((template, at) => (at === 0 ? design : switchTemplate(design, template))), [design]);
  const colours = useMemo(() => ({ wall: wallColour(facts.event.themeConfig.primaryColor), weave: facts.event.themeConfig.accentColor }), [facts.event.themeConfig]);
  const key = useMemo(() => JSON.stringify([design, facts, platform]), [design, facts, platform]);

  useEffect(() => {
    let old = false;
    onVideo("making");
    const timer = setTimeout(async () => {
      try {
        const canvases: HTMLCanvasElement[] = [];
        // One at a time, because four large pictures at once is too much for a small phone.
        for (const picture of pictures.current.slice(0, 4)) canvases.push((await takePicture(picture!, shape.width)).canvas);
        if (old) return;
        setPosters({ key, canvases });
        const video = await makeMovingVideo(shape, SECONDS, (pen, time, size) => drawFrame(pen, size, canvases, colours, time));
        if (old) return;
        onVideo(video && new File([video], fileName([facts.event.name || "my", shape.name, "post"], video.name.split(".").pop()!), { type: video.type }));
      } catch {
        if (!old) onVideo(null);
      }
    }, 350);
    return () => { old = true; clearTimeout(timer); };
  }, [key, shape, colours, facts.event.name, onVideo]);

  const ready = posters?.key === key ? posters.canvases : null;

  useEffect(() => {
    const less = window.matchMedia("(prefers-reduced-motion: reduce)");
    const follow = () => setCalm(less.matches);
    follow();
    less.addEventListener("change", follow);
    return () => less.removeEventListener("change", follow);
  }, []);

  useEffect(() => {
    const pen = screen.current?.getContext("2d");
    if (!ready || !pen) return;
    const size = { width: pen.canvas.width, height: pen.canvas.height };
    const show = (time: number) => drawFrame(pen, size, ready, colours, time);
    // People who asked for less motion get the first picture, and it plays once when they ask.
    if (calm && plays === 0) return show(0);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const passed = (now - start) / 1000;
      if (calm && passed > SECONDS) return show(SECONDS);
      // Whole frames only, so the preview shows what the file has.
      show(Math.min(SECONDS, Math.floor((passed % (SECONDS + REST)) * FRAMES_PER_SECOND) / FRAMES_PER_SECOND));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, colours, calm, plays]);

  return (
    <div className="relative">
      {!ready && <ScaledPicture design={design} facts={facts} platform={platform} />}
      <canvas ref={screen} width={shape.width / 2} height={shape.height / 2} role="img" aria-label="Your post as a short video" className={ready ? "block w-full" : "hidden"} />
      {ready && calm && <button type="button" onClick={() => setPlays(plays + 1)} className={`absolute bottom-3 left-3 rounded-lg border-2 border-ink bg-white px-4 py-1.5 text-lg font-semibold text-ink ${FOCUS}`}>Play</button>}

      {/* The four posters at their real size. They are turned into pictures, and the pictures are moved. */}
      <div aria-hidden="true" inert className="pointer-events-none fixed left-[-9999px] top-0">
        {designs.map((one, at) => <Picture key={at} ref={(node) => { pictures.current[at] = node; }} design={one} facts={facts} platform={platform} />)}
      </div>
    </div>
  );
}
