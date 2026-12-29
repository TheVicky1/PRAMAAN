"use client";

import { useEffect, useState } from "react";
import { BadgeLanyard } from "@/components/organiser/BadgeLanyard";
import { BadgePreview, type BadgeHolder } from "@/components/organiser/BadgePreview";
import type { PublicEvent } from "@/lib/events/public-event";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";
import { StepTitle } from "./ui";

/** Stands on the badge until the real name is there. */
export const YOUR_NAME: Record<LanguageCode, string> = {
  "hi-IN": "आपका नाम",
  "ta-IN": "உங்கள் பெயர்",
  "te-IN": "మీ పేరు",
  "kn-IN": "ನಿಮ್ಮ ಹೆಸರು",
  "ml-IN": "നിങ്ങളുടെ പേര്",
  "bn-IN": "আপনার নাম",
  "mr-IN": "तुमचं नाव",
  "gu-IN": "તમારું નામ",
  "pa-IN": "ਤੁਹਾਡਾ ਨਾਮ",
  "od-IN": "ଆପଣଙ୍କ ନାମ",
};

/** What is being done right now. */
export const DOING = {
  voice: "Sarvam is listening to you and writing your name in two scripts.",
  letter: "Sarvam is reading your letter.",
  name: "Sarvam is writing your name in two scripts.",
  correction: "Sarvam is listening to what you want to change.",
  send: "Your badge is on its way to the organiser.",
} as const;
export type Doing = keyof typeof DOING;

const NEXT_SCRIPT_MS = 1400;
const RAYS = Array.from({ length: 12 }, (_, ray) => {
  const at = (part: number) => {
    const turn = ((ray + part) / 12) * Math.PI * 2;
    return `${(50 + Math.cos(turn) * 50).toFixed(2)} ${(50 + Math.sin(turn) * 50).toFixed(2)}`;
  };
  return `M50 50L${at(0)}L${at(0.5)}z`;
}).join("");

/** The event's own badge on its lanyard, while Sarvam works on the name. */
export function MakingBadge({ event, language, doing, holder = null }: {
  event: PublicEvent;
  language: LanguageCode;
  doing: Doing;
  /** The badge as it is now, when it is being changed or sent. */
  holder?: BadgeHolder | null;
}) {
  const start = SUPPORTED_LANGUAGES.findIndex(({ code }) => code === language);
  const { primaryColor, accentColor } = event.themeConfig;
  const [turn, setTurn] = useState(0);
  const named = Boolean(holder?.fullNameEn.trim());
  useEffect(() => {
    if (named || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn((now) => now + 1), NEXT_SCRIPT_MS);
    return () => clearInterval(timer);
  }, [named]);
  const script = SUPPORTED_LANGUAGES[(Math.max(0, start) + turn) % SUPPORTED_LANGUAGES.length]!.code;
  const shown = named && holder ? holder : { languageCode: script, fullNameEn: "Your name", fullNameNative: YOUR_NAME[script], fields: {} };

  return (
    <div className="fill grid gap-5 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[2fr_3fr] lg:gap-8">
      <div className="flex flex-col lg:justify-center">
        <div role="status">
          <StepTitle id="working" language={language} />
          <p className="mt-3 text-xl leading-snug lg:mt-5">{DOING[doing]}</p>
        </div>
        <p className="mt-2 text-lg leading-snug text-ink-soft">This can take a few seconds. Keep this page open.</p>
      </div>
      {/* Only to look at. What matters is said in the words beside it. */}
      <div aria-hidden="true" inert className="hand-drawn relative grid min-h-[26rem] justify-items-center overflow-hidden bg-signal px-6 pb-8">
        <svg viewBox="0 0 100 100" className="absolute left-1/2 top-1/2 size-[90rem] -translate-1/2 animate-rays text-white/45 motion-reduce:animate-none"><path d={RAYS} fill="currentColor" /></svg>
        <div className="relative w-full max-w-[19rem] origin-[50%_-8rem] animate-swing self-center motion-reduce:animate-none lg:max-w-[22rem]">
          {/* The straps go on up to the top edge, so the badge hangs from something. */}
          {(["-ml-[26px]", "ml-[10px]"] as const).map((place) => (
            <span key={place} className={`absolute bottom-[calc(100%-2px)] left-1/2 h-[60rem] w-4 border-x-[2.5px] border-ink ${place}`} style={{ background: `linear-gradient(90deg, ${primaryColor} 38%, ${accentColor} 38% 62%, ${primaryColor} 62%)` }} />
          ))}
          <BadgeLanyard primaryColor={primaryColor} accentColor={accentColor} />
          <div className="relative overflow-hidden rounded-2xl">
            <BadgePreview event={event} issuerName={event.issuerName} holder={shown} hideDetails />
            <div className="absolute inset-y-0 left-0 z-20 w-1/2 animate-shine bg-linear-to-r from-transparent via-white/45 to-transparent motion-reduce:hidden" />
          </div>
        </div>
      </div>
    </div>
  );
}
