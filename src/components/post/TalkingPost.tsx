"use client";

import { useEffect, useRef, useState } from "react";
import { fileName, saveFile } from "@/components/card/export";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { ParticipateError, toProblem } from "@/components/participate/participate-api";
import { Notice } from "@/components/participate/ui";
import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import { sayHello } from "./api";
import { makeVideo } from "./video";

interface Video {
  /** The picture it was made from. */
  key: string;
  file: File;
  url: string;
  canShare: boolean;
}

/** The post as a short video that says the person's name. */
export function TalkingPost({ holder, pictureKey, ready, takeCanvas, nameParts, shareText }: {
  holder: BadgeHolder;
  /** Changes with the picture, so an old video is never offered for a new one. */
  pictureKey: string;
  ready: boolean;
  takeCanvas: () => Promise<HTMLCanvasElement>;
  nameParts: string[];
  shareText: string;
}) {
  const [supported, setSupported] = useState(false);
  const [making, setMaking] = useState<string | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [problem, setProblem] = useState<{ key: string; message: string } | null>(null);
  const work = useRef<AbortController | null>(null);

  useEffect(() => setSupported(typeof VideoEncoder !== "undefined" && typeof OfflineAudioContext !== "undefined"), []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);
  // Leaving, or changing the picture, makes the work useless.
  const key = JSON.stringify([pictureKey, holder.languageCode, holder.fullNameEn, holder.fullNameNative]);
  useEffect(() => () => work.current?.abort(), [key]);

  const name = holder.fullNameEn.trim() || holder.fullNameNative.trim();
  if (!supported || !name) return null;

  const make = async () => {
    const mine = new AbortController();
    work.current = mine;
    setProblem(null);
    setMaking(key);
    try {
      const [canvas, sound] = await Promise.all([takeCanvas(), sayHello(name, holder.fullNameNative.trim(), holder.languageCode, mine.signal)]);
      if (mine.signal.aborted) return;
      const made = await makeVideo(canvas, sound);
      if (mine.signal.aborted) return;
      if (!made) throw new ParticipateError("This browser could not make the video. Your picture still works everywhere.");
      const file = new File([made], fileName([...nameParts, "video"], made.name.split(".").pop()!), { type: made.type });
      setVideo({ key, file, url: URL.createObjectURL(file), canShare: Boolean(navigator.canShare?.({ files: [file] })) });
    } catch (error) {
      if (mine.signal.aborted) return;
      const { code, message } = toProblem(error);
      setProblem({ key, message: code === "BAD_REQUEST" ? "We could not say this name. Check that it has only letters." : message });
    } finally {
      if (work.current === mine) setMaking(null);
    }
  };

  const share = async (file: File) => {
    setProblem(null);
    try {
      await navigator.share({ files: [file], text: shareText });
    } catch (error) {
      if ((error as Error).name !== "AbortError") setProblem({ key, message: "Your phone could not open sharing. Save the video instead." });
    }
  };

  const busy = making === key;
  const current = video?.key === key ? video : null;
  return (
    <div className="space-y-3">
      {!current && (
        <button type="button" onClick={() => void make()} disabled={!ready || busy} className={SECONDARY}>
          {busy ? "Making your video…" : "Make a video that says my name"}
        </button>
      )}
      {current && (
        <div className="flex flex-wrap items-end gap-5 rounded-2xl border-[3px] border-ink bg-white p-4">
          <video controls playsInline src={current.url} aria-label="Your video" className="h-72 w-auto max-w-full rounded-lg border-2 border-ink" />
          <div className="space-y-3">
            <p className="max-w-xs text-lg leading-snug">Press play to hear it.{current.file.type === "video/webm" && " WhatsApp may not play this kind of video. If it doesn’t, share the picture."}</p>
            <div className="flex flex-wrap gap-3">
              {current.canShare && <button type="button" onClick={() => void share(current.file)} className={PRIMARY}>Share the video</button>}
              <button type="button" onClick={() => saveFile(current.file)} className={current.canShare ? SECONDARY : PRIMARY}>Save as video</button>
            </div>
          </div>
        </div>
      )}
      <p role="status" className="sr-only">{busy ? "Making your video." : current ? "Your video is ready." : ""}</p>
      {problem?.key === key && <Notice>{problem.message}</Notice>}
    </div>
  );
}
