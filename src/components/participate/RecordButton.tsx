"use client";

import { useEffect, useRef, useState } from "react";
import { FOCUS } from "@/components/organiser/ui";
import type { LanguageCode } from "@/types/pramaan";
import { AIM_SECONDS, MAX_RECORDING_MS, RecorderError, startRecording, type Recording } from "./recorder";
import { Bilingual, Notice } from "./ui";

const clock = (seconds: number) => `0:${String(seconds).padStart(2, "0")}`;

interface Props {
  language: LanguageCode;
  /** Runs inside the tap that starts and the tap that stops. */
  onTap?: () => void;
  onRecorded: (audio: File) => void;
  onActive?: (active: boolean) => void;
  aimSeconds?: number;
  maxMs?: number;
}

export function RecordButton({ language, onTap, onRecorded, onActive, aimSeconds = AIM_SECONDS, maxMs = MAX_RECORDING_MS }: Props) {
  const [phase, setPhase] = useState<"idle" | "asking" | "recording">("idle");
  const [progress, setProgress] = useState({ elapsedMs: 0, level: 0 });
  const [problem, setProblem] = useState<string | null>(null);
  const recording = useRef<Recording | null>(null);
  const leaving = useRef<AbortController | null>(null);

  useEffect(() => () => leaving.current?.abort(), []);

  const start = async () => {
    const left = new AbortController();
    leaving.current = left;
    setProblem(null);
    setProgress({ elapsedMs: 0, level: 0 });
    setPhase("asking");
    onActive?.(true);
    try {
      recording.current = await startRecording(setProgress, left.signal, maxMs);
      setPhase("recording");
      const audio = await recording.current.result;
      if (!left.signal.aborted) onRecorded(audio);
    } catch (error) {
      if (left.signal.aborted) return;
      setProblem(error instanceof RecorderError ? error.message : "The recording stopped unexpectedly. Try again.");
    }
    if (left.signal.aborted) return;
    setPhase("idle");
    onActive?.(false);
  };

  const active = phase === "recording";
  const tap = () => {
    if (phase === "asking") return;
    onTap?.();
    if (active) recording.current?.stop();
    else void start();
  };

  const seconds = Math.floor(progress.elapsedMs / 1000);
  return (
    <div className="flex flex-col items-center gap-4">
      <button type="button" onClick={tap} aria-disabled={phase === "asking"} className={`group flex flex-col items-center gap-4 rounded-3xl px-4 pt-6 text-center text-2xl font-semibold ${FOCUS}`}>
        <span className="relative grid size-36 place-items-center">
          {active && (
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-geru/25 transition-transform duration-100"
              style={{ transform: `scale(${1 + Math.min(progress.level, 0.6) * 0.6})` }}
            />
          )}
          <span className={`relative grid size-36 place-items-center rounded-full border-[3px] border-ink ${active ? "bg-geru text-white" : "bg-signal text-ink group-hover:bg-signal-deep"}`}>
            <svg aria-hidden="true" viewBox="0 0 48 48" className="size-16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              {active
                ? <rect x="13" y="13" width="22" height="22" rx="3" fill="currentColor" />
                : <><rect x="17" y="5" width="14" height="24" rx="7" /><path d="M10 23c0 8 6 13.500 14 13.500S38 31 38 23M24 37v7M17 44h14" /></>}
            </svg>
          </span>
        </span>
        <span><Bilingual id={active ? "tapToStop" : "tapToSpeak"} language={language} /></span>
      </button>

      {active ? (
        <div className="w-full max-w-xs text-center">
          <p aria-hidden="true" className="text-3xl font-semibold tabular-nums">{clock(seconds)} <span className="text-ink-soft">/ {clock(aimSeconds)}</span></p>
          <div aria-hidden="true" className="mt-2 h-3 overflow-hidden rounded-full border-2 border-ink bg-white">
            <div className="h-full bg-peacock" style={{ width: `${Math.min(100, (seconds / aimSeconds) * 100)}%` }} />
          </div>
          {seconds >= aimSeconds && <p className="mt-2 text-lg">Finish now. It stops at {maxMs / 1000} seconds.</p>}
        </div>
      ) : (
        <p className="text-lg text-ink-soft">{phase === "asking" ? "Allow the microphone when your phone asks." : `About ${aimSeconds} seconds is enough.`}</p>
      )}
      <p role="status" className="sr-only">{active ? "Recording" : ""}</p>
      {problem && <Notice>{problem}</Notice>}
    </div>
  );
}
