"use client";

import { useEffect, useState } from "react";
import { Rays } from "@/components/app/Rays";
import { VOLUNTEER_ITEMS } from "@/lib/agnipariksha/items";
import { htmlLang } from "@/lib/languages";
import { EMPTY_ANSWER, isBlank, type Draft } from "./draft";

const NEXT_NAME_MS = 1600;

/** The person's own names, one after the other, while they are being sent. */
export function SendingNames({ draft }: { draft: Draft }) {
  const given = VOLUNTEER_ITEMS.map(({ slot, title }) => ({ slot, title, ...(draft.answers[slot] ?? EMPTY_ANSWER) })).filter((answer) => !isBlank(answer));
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn((now) => now + 1), NEXT_NAME_MS);
    return () => clearInterval(timer);
  }, []);
  const shown = given[turn % given.length];
  return (
    <div className="fill grid gap-6 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[2fr_3fr] lg:gap-8">
      <div role="status" className="flex flex-col lg:justify-center">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight">Sending your names</h1>
        <p className="mt-4 text-xl leading-snug">Keep this page open. On a slow connection it can take a minute.</p>
      </div>
      {/* Only to look at. It does not count what has arrived, so it never says so. */}
      <div aria-hidden="true" className="hand-drawn relative grid min-h-[22rem] place-items-center overflow-hidden bg-signal p-6">
        <Rays />
        {shown && (
          <div className="relative w-full max-w-md animate-swing motion-reduce:animate-none">
            <div key={shown.slot} className="hand-drawn animate-badge-in bg-white p-6 text-center motion-reduce:animate-none sm:p-8">
              <p className="text-lg text-ink-soft">{shown.title}</p>
              <p lang={htmlLang(draft.language)} className="mt-2 font-native text-4xl font-bold leading-normal wrap-anywhere">{shown.expectedNative || shown.expectedEn}</p>
              {shown.expectedNative && <p className="mt-1 text-2xl wrap-anywhere">{shown.expectedEn}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
