"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_RECORDING_MS, RecorderError, startRecording, type Recording } from "@/components/participate/recorder";
import { phrase } from "@/components/participate/phrases";
import { htmlLang } from "@/lib/languages";
import type { LanguageCode } from "@/types/pramaan";

const RING = "focus-visible:outline-4 focus-visible:outline-offset-6 focus-visible:outline-cobalt";

/** One round button. Tap to talk, tap again when done. */
export function Mic({ language, small = false, label, busy = false, onTap, onRecorded, onProblem }: {
  language: LanguageCode;
  small?: boolean;
  /** What screen readers say while it is not recording. */
  label: string;
  busy?: boolean;
  /** Runs inside the tap, which is when a phone allows sound to be prepared. */
  onTap?: () => void;
  onRecorded: (audio: File) => void;
  onProblem: (message: string | null) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "asking" | "recording">("idle");
  const [{ elapsedMs, level }, setProgress] = useState({ elapsedMs: 0, level: 0 });
  const recording = useRef<Recording | null>(null);
  const leaving = useRef<AbortController | null>(null);
  useEffect(() => () => leaving.current?.abort(), []);
  // The page can change while someone talks, such as a name they fix. The newest one gets the recording.
  const recorded = useRef(onRecorded);
  useEffect(() => { recorded.current = onRecorded; }, [onRecorded]);

  const start = async () => {
    const left = new AbortController();
    leaving.current = left;
    onProblem(null);
    setProgress({ elapsedMs: 0, level: 0 });
    setPhase("asking");
    try {
      recording.current = await startRecording(setProgress, left.signal);
      if (left.signal.aborted) return;
      setPhase("recording");
      const audio = await recording.current.result;
      if (left.signal.aborted) return;
      setPhase("idle");
      recorded.current(audio);
    } catch (error) {
      if (left.signal.aborted) return;
      setPhase("idle");
      onProblem(error instanceof RecorderError ? error.message : "The recording stopped. Try again.");
    }
  };
  const active = phase === "recording";
  const tap = () => {
    if (phase === "asking" || busy) return;
    onTap?.();
    if (active) recording.current?.stop();
    else void start();
  };

  const seconds = Math.floor(elapsedMs / 1000);
  const last = MAX_RECORDING_MS / 1000;
  const words = phrase(active ? "tapToStop" : "tapToSpeak", language);
  return (
    <div className={small ? "" : "flex flex-col items-center gap-5 text-center"}>
      <button
        type="button"
        onClick={tap}
        aria-disabled={phase === "asking" || busy}
        aria-label={active ? "Stop recording" : label}
        className={`relative grid shrink-0 place-items-center rounded-full text-white transition-colors ${small ? "size-14" : "size-44"} ${active ? "bg-geru" : "bg-ink hover:bg-cobalt"} ${busy ? "opacity-50" : ""} ${RING}`}
      >
        {active && <span aria-hidden="true" className="absolute inset-0 -z-0 rounded-full border-4 border-geru transition-transform duration-100 motion-reduce:hidden" style={{ transform: `scale(${1.08 + Math.min(level, 0.6) * (small ? 0.5 : 0.8)})` }} />}
        <svg aria-hidden="true" viewBox="0 0 48 48" className={small ? "size-7" : "size-20"} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          {active
            ? <rect x="14" y="14" width="20" height="20" rx="3" fill="currentColor" />
            : <><rect x="17" y="5" width="14" height="24" rx="7" fill="currentColor" /><path d="M10 23c0 8 6 13.500 14 13.500S38 31 38 23M24 37v7M17 44h14" /></>}
        </svg>
      </button>
      {!small && (
        <p>
          <span lang={htmlLang(language)} className="block font-native text-2xl font-semibold leading-normal">{words.native}</span>
          <span className="block text-lg">{active ? `${words.english} · 0:${String(seconds).padStart(2, "0")}` : words.english}</span>
          {active && seconds >= last - 6 && <span className="block text-lg font-semibold">It stops at {last} seconds.</span>}
          {phase === "asking" && <span className="block text-lg">Allow the microphone when your browser asks.</span>}
        </p>
      )}
      <p role="status" className="sr-only">{active ? "Recording" : ""}</p>
    </div>
  );
}
