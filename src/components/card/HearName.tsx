"use client";

import { useRef, useState } from "react";
import { FOCUS } from "@/components/organiser/ui";
import { phrase } from "@/components/participate/phrases";
import { Notice } from "@/components/participate/ui";
import { htmlLang } from "@/lib/languages";
import type { LanguageCode } from "@/types/pramaan";

/** A sound element only says that it failed, so the server is asked why. */
export async function soundProblem(src: string): Promise<string> {
  const status = await fetch(src, { headers: { Range: "bytes=0-1" }, cache: "no-store" }).then((reply) => reply.status, () => 0);
  if (status === 429) return "Many people are listening right now. Wait a minute, then try again.";
  if (status === 409 || status === 404) return "This card is no longer valid. Open the page again to see its status.";
  return "The name didn't play. Check your connection and volume, then try again.";
}

export function HearName({ src, language, label = "Hear this name" }: { src: string; language: LanguageCode; label?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [problem, setProblem] = useState<string | null>(null);

  // The sound starts inside the tap, or an iPhone refuses to play it.
  const tap = async () => {
    const player = audio.current;
    if (!player || phase === "loading") return;
    if (phase === "playing") return player.pause();
    setProblem(null);
    setPhase("loading");
    if (player.error) player.load();
    player.currentTime = 0;
    try {
      await player.play();
    } catch {
      setProblem(await soundProblem(src));
      setPhase("idle");
    }
  };

  const playing = phase === "playing";
  return (
    <div className="mt-5">
      <button type="button" onClick={tap} aria-disabled={phase === "loading"} className={`hand-drawn flex items-center gap-4 bg-signal px-6 py-3 text-left text-xl font-semibold hover:bg-signal-deep aria-disabled:cursor-progress ${FOCUS}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 shrink-0" fill="currentColor">
          {playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 4v16l13-8z" />}
        </svg>
        <span>
          <span lang={htmlLang(language)} className="block font-native leading-normal">{phrase("hearIt", language).native}</span>
          <span className="block text-lg leading-tight">{phase === "loading" ? "Getting the sound" : playing ? "Stop" : label}</span>
        </span>
      </button>
      {/* preload="none": a scan alone must not make a new sound. */}
      <audio ref={audio} src={src} preload="none" onPlaying={() => setPhase("playing")} onPause={() => setPhase("idle")} onEnded={() => setPhase("idle")} />
      {problem && <div className="mt-4"><Notice>{problem}</Notice></div>}
    </div>
  );
}
