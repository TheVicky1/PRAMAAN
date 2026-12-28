"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { FOCUS, TextField } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import type { LanguageCode } from "@/types/pramaan";
import { dictationClass, listen, type Dictation } from "./dictation";

type Props = Omit<ComponentProps<typeof TextField>, "onChange" | "value"> & {
  value: string;
  onText: (text: string) => void;
  speakLanguage: LanguageCode | "en-IN";
  /** Something else is using the microphone. */
  busy: boolean;
  onListening: (listening: boolean) => void;
};

/** A text box that can also be filled by voice, where the browser can do that. */
export function SpeakField({ value, onText, speakLanguage, busy, onListening, readOnly, ...field }: Props) {
  const [canSpeak, setCanSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const dictation = useRef<Dictation | null>(null);

  useEffect(() => {
    setCanSpeak(dictationClass() !== undefined);
    return () => dictation.current?.cancel();
  }, []);

  const speak = () => {
    if (listening) return dictation.current?.stop();
    setProblem(null);
    setSpoken(false);
    setListening(true);
    onListening(true);
    dictation.current = listen(speakLanguage, (result) => {
      setListening(false);
      onListening(false);
      if ("problem" in result) return setProblem(result.problem);
      setSpoken(true);
      onText(result.text);
    });
  };

  return (
    <div>
      <div className="flex items-end gap-2.5">
        <div className="min-w-0 grow">
          <TextField
            {...field}
            value={value}
            readOnly={readOnly || listening}
            onChange={(event) => {
              setProblem(null);
              onText(event.target.value);
            }}
          />
        </div>
        {canSpeak && (
          <button
            type="button"
            onClick={speak}
            disabled={busy}
            aria-label={`${listening ? "Stop" : "Speak"}: ${field.label}`}
            className={`flex shrink-0 items-center gap-2 rounded-lg border-2 border-ink px-3.5 py-2.5 text-lg font-semibold disabled:opacity-50 ${listening ? "bg-geru text-white" : "bg-signal text-ink enabled:hover:bg-signal-deep"} ${FOCUS}`}
          >
            <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
              {listening
                ? <rect x="11" y="11" width="26" height="26" rx="3" fill="currentColor" />
                : <><rect x="17" y="5" width="14" height="24" rx="7" /><path d="M10 23c0 8 6 13.500 14 13.500S38 31 38 23M24 37v7M17 44h14" /></>}
            </svg>
            {listening ? "Stop" : "Speak"}
          </button>
        )}
      </div>
      <p role="status" className="text-lg leading-snug">
        {listening && <span className="mt-2 block">Listening. Say only the name.</span>}
        {spoken && value && <span className="mt-2 block font-semibold">Check every letter and fix anything that&rsquo;s wrong.</span>}
      </p>
      {problem && <div className="mt-2"><Notice>{problem}</Notice></div>}
    </div>
  );
}
