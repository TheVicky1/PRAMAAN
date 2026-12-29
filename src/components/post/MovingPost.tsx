"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fileName, takePicture } from "@/components/card/export";
import { FOCUS } from "@/components/organiser/ui";
import type { Platform } from "@/lib/post/posts";
import { switchTemplate, type Design, type PictureFacts } from "./design";
import { FRAMES_PER_SECOND, WALL_LOOKS, drawFrame, newThings, posterTemplates, secondsFor, sprite, type Reel } from "./motion";
import { makeMusic } from "./music";
import { Picture } from "./Picture";
import { PLATFORM } from "./platforms";
import { CARD_SIZE, ReelTitle, reelCards } from "./ReelCards";
import { ScaledPicture } from "./ScaledPicture";
import { makeMovingVideo } from "./video";

/** Frames for the posters, after the event's own two colours. */
const FRAMES = ["#fff4d9", "#1b1642", "#f28fb0", "#ffc72c", "#b9a6f2", "#0b6f67"];

/** The preview stays on the name this long before it starts again. */
const REST = 1.2;

interface Made {
  key: string;
  reel: Reel;
  seconds: number;
  /** Null when this browser can't make music. */
  music: AudioBuffer | null;
}

/**
 * The post as a video of about twelve seconds. It plays here, and is made into
 * a file on the person's own device. `onVideo` gets "making", then the file, or
 * null when this browser can't make one.
 */
export function MovingPost({ design, facts, platform, onVideo }: {
  design: Design;
  facts: PictureFacts;
  platform: Platform;
  onVideo: (video: File | "making" | null) => void;
}) {
  const shape = PLATFORM[platform];
  const pictures = useRef<(HTMLDivElement | null)[]>([]);
  const cardPictures = useRef<(HTMLDivElement | null)[]>([]);
  const titlePicture = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [done, setDone] = useState(0);
  const [calm, setCalm] = useState(false);
  const [plays, setPlays] = useState(0);
  const [speaker, setSpeaker] = useState<AudioContext | null>(null);

  // The same words, colours and photo in the other designs.
  const designs = useMemo(() => posterTemplates(design.template).map((template, at) => (at === 0 ? design : switchTemplate(design, template))), [design]);
  const cards = reelCards(facts);
  // The page can draw this again with the same post. Only a real change makes a new video.
  const key = JSON.stringify([design, facts, platform]);
  const latest = useRef({ facts, onVideo });
  useEffect(() => { latest.current = { facts, onVideo }; });

  useEffect(() => {
    const left = new AbortController();
    const { facts: { event }, onVideo: tell } = latest.current;
    const old = () => left.signal.aborted;
    tell("making");
    setDone(0);
    const timer = setTimeout(async () => {
      try {
        const { primaryColor, accentColor } = event.themeConfig;
        const frames = [primaryColor, accentColor, ...FRAMES];
        const take = async (node: HTMLElement | null, width: number) => {
          const { canvas } = await takePicture(node!, width);
          left.signal.throwIfAborted();
          return canvas;
        };
        const reel: Reel = { cover: await take(pictures.current[0], shape.width), posters: [], wall: [], cards: [], title: await take(titlePicture.current, shape.width), light: [primaryColor, accentColor, "#f28fb0"] };
        // One at a time, because many large pictures at once is too much for a small phone.
        const nodes = pictures.current.filter((node) => node !== null);
        for (const [at, node] of nodes.entries()) {
          const picture = at === 0 ? reel.cover : await take(node, shape.width * 0.7);
          reel.posters[at] = sprite(picture, shape.width * 0.7, frames[at % frames.length], 0.045);
          for (let look = at; look < WALL_LOOKS; look += nodes.length) reel.wall[look] = sprite(picture, shape.width * 0.3, frames[(look + Math.floor(look / nodes.length) * 3) % frames.length], 0.06);
        }
        for (const card of cardPictures.current) if (card) reel.cards.push(sprite(await take(card, CARD_SIZE.width), shape.width * 0.82, "#ffffff", 0));
        const seconds = secondsFor(reel.cards.length);
        const music = await makeMusic(seconds, newThings(reel.cards.length)).catch(() => null);
        if (old()) return;
        setMade({ key, reel, seconds, music });
        const video = await makeMovingVideo(shape, seconds, (pen, time, size) => drawFrame(pen, size, reel, time), {
          music: Promise.resolve(music),
          unwanted: left.signal,
          onProgress: (part) => setDone(Math.floor(part * 20) / 20),
        });
        if (old()) return;
        tell(video && new File([video], fileName([event.name || "my", shape.name, "post"], video.name.split(".").pop()!), { type: video.type }));
        setDone(1);
      } catch {
        if (!old()) tell(null);
      }
    }, 350);
    return () => { left.abort(); clearTimeout(timer); };
  }, [key, shape]);

  const ready = made?.key === key ? made : null;

  useEffect(() => {
    const less = window.matchMedia("(prefers-reduced-motion: reduce)");
    const follow = () => setCalm(less.matches);
    follow();
    less.addEventListener("change", follow);
    return () => less.removeEventListener("change", follow);
  }, []);

  useEffect(() => () => void speaker?.close().catch(() => undefined), [speaker]);

  useEffect(() => {
    const pen = screen.current?.getContext("2d");
    if (!ready || !pen) return;
    const { reel, seconds, music } = ready;
    const size = { width: pen.canvas.width, height: pen.canvas.height };
    const show = (time: number) => drawFrame(pen, size, reel, time);
    // People who asked for less motion get the first picture, and it plays once when they ask.
    if (calm && plays === 0) return show(0);
    let frame = 0;
    let shown = -1;
    let round = -1;
    let song: AudioBufferSourceNode | null = null;
    const start = performance.now();
    const tick = (now: number) => {
      const passed = Math.max(0, (now - start) / 1000);
      if (calm && passed > seconds) return show(seconds);
      const thisRound = Math.floor(passed / (seconds + REST));
      if (thisRound !== round) {
        round = thisRound;
        song?.disconnect();
        if (speaker && music) {
          song = speaker.createBufferSource();
          song.buffer = music;
          song.connect(speaker.destination);
          song.start(0, passed % (seconds + REST));
        }
      }
      // Whole frames only, so the preview shows what the file has and never draws one twice.
      const at = Math.floor(Math.min(seconds, passed % (seconds + REST)) * FRAMES_PER_SECOND);
      if (at !== shown) show((shown = at) / FRAMES_PER_SECOND);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); song?.disconnect(); };
  }, [ready, calm, plays, speaker]);

  const button = `rounded-lg border-2 border-ink bg-white px-3 py-1 text-base font-semibold text-ink ${FOCUS}`;
  return (
    <div>
      {/* Above the video, so it never covers the words in it. */}
      <div className="relative flex min-h-13 flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-white px-3 py-2 text-base text-ink">
        <span>{done < 1 ? `Making your video, ${Math.round(done * 100)}%` : ready && !ready.music ? "Your video" : "Your video, with music"}</span>
        <span className="flex gap-2">
          {ready && calm && <button type="button" onClick={() => setPlays(plays + 1)} className={button}>Play</button>}
          {/* Browsers only allow sound after a tap. The saved video always has it. */}
          {ready?.music && <button type="button" aria-pressed={Boolean(speaker)} onClick={() => setSpeaker(speaker ? null : new AudioContext())} className={button}>{speaker ? "Sound off" : "Hear it"}</button>}
        </span>
        <span role="progressbar" aria-label="Making your video" aria-valuenow={Math.round(done * 100)} aria-valuemin={0} aria-valuemax={100} hidden={done >= 1} className="absolute bottom-0 left-0 h-1 bg-geru transition-[width]" style={{ width: `${Math.max(4, done * 100)}%` }} />
      </div>
      {!ready && <ScaledPicture design={design} facts={facts} platform={platform} />}
      <canvas ref={screen} width={shape.width / 2} height={shape.height / 2} role="img" aria-label="Your post as a video" className={ready ? "block w-full" : "hidden"} />

      {/* The posters and cards at their real size. They are turned into pictures, and the pictures are moved. */}
      <div aria-hidden="true" inert className="pointer-events-none fixed left-[-9999px] top-0">
        {designs.map((one, at) => <Picture key={at} ref={(node) => { pictures.current[at] = node; }} design={one} facts={facts} platform={platform} />)}
        {cards.map((card, at) => card((node) => { cardPictures.current[at] = node; }))}
        <ReelTitle ref={titlePicture} facts={facts} width={shape.width} height={shape.height} />
      </div>
    </div>
  );
}
