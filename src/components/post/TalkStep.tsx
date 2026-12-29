"use client";

import { useState } from "react";
import { LANGUAGE_SAMPLES } from "@/components/marketing/language-samples";
import { FOCUS, PRIMARY } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import { ANSWER_LIMIT } from "@/lib/post/posts";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";
import { newDesign } from "./design";
import { ownEvent } from "./made";
import { Mic } from "./Mic";
import { ScaledPicture } from "./ScaledPicture";
import { Heading } from "./Heading";

/** The step keeps the text, so it is still there after a look at the microphone. */
export function TypeBox({ id, label, busy, button, text, onText, onSend }: { id: string; label: string; busy: boolean; button: string; text: string; onText: (text: string) => void; onSend: (text: string) => void }) {
  return (
    <form className="w-full" onSubmit={(submit) => { submit.preventDefault(); if (text.trim() && !busy) onSend(text.trim()); }}>
      <label htmlFor={id} className="text-lg font-semibold">{label}</label>
      <textarea id={id} rows={4} maxLength={ANSWER_LIMIT} value={text} onChange={(change) => onText(change.target.value)} className={`mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 font-native text-lg text-ink ${FOCUS}`} />
      <button type="submit" disabled={busy || !text.trim()} className={`mt-3 ${PRIMARY}`}>{button}</button>
    </form>
  );
}

const TOGGLE = `rounded-sm text-lg font-semibold underline underline-offset-4 ${FOCUS}`;

export function TalkStep({ eventName, language, onLanguage, site, busy, problem, onProblem, onTap, onAnswer }: {
  /** Null when we don't know the event yet. */
  eventName: string | null;
  language: LanguageCode;
  /** Null when the badge already says which language. */
  onLanguage: ((code: LanguageCode) => void) | null;
  site: string;
  busy: boolean;
  problem: string | null;
  onProblem: (message: string | null) => void;
  onTap: () => void;
  onAnswer: (given: File | string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const { nameEn, nameNative } = LANGUAGE_SAMPLES[language];
  const sample = {
    event: ownEvent("Kaveri Codefest"), site,
    holder: { languageCode: language, fullNameEn: nameEn.join(" "), fullNameNative: nameNative.join(" "), fields: {} },
  };
  return (
    <div className="grid grid-cols-1 items-center gap-x-16 gap-y-14 lg:grid-cols-[1.15fr_1fr]">
      <section>
        <Heading>{eventName ? `What happened at ${eventName}?` : "What happened at your event?"}</Heading>
        <p className="mt-5 max-w-[34ch] text-2xl leading-snug">Talk for 20 seconds, like you’re telling a friend. You’ll get a finished post.</p>
        {onLanguage && (
          <p className="mt-6 text-xl">
            <label htmlFor="post-language">I’ll speak in </label>
            <select id="post-language" value={language} disabled={busy} onChange={(change) => onLanguage(change.target.value as LanguageCode)} className={`cursor-pointer rounded-lg border-2 border-ink bg-white px-3 py-2 font-native text-lg font-semibold ${FOCUS}`}>
              {SUPPORTED_LANGUAGES.map(({ code, nativeName, englishName }) => <option key={code} value={code}>{nativeName} ({englishName})</option>)}
            </select>
          </p>
        )}
        <div className="mt-9 flex max-w-[32rem] flex-col items-center gap-5 sm:items-start">
          {typing
            ? <TypeBox id="post-first" label="What did you do? Any language is fine." busy={busy} button="Next" text={typed} onText={setTyped} onSend={onAnswer} />
            : <Mic language={language} label="Tap to speak" busy={busy} onTap={onTap} onRecorded={onAnswer} onProblem={onProblem} />}
          <p role="status" className={busy ? "text-xl font-semibold" : "sr-only"}>{busy ? "Listening to what you said…" : ""}</p>
          {problem && <Notice>{problem}</Notice>}
          {!busy && <button type="button" onClick={() => { onProblem(null); setTyping(!typing); }} className={TOGGLE}>{typing ? "I’ll talk instead" : "I’d rather type"}</button>}
        </div>
      </section>
      <figure className="mx-auto w-full max-w-[30rem]" aria-label="Two example posts">
        <div aria-hidden="true" inert className="relative pb-[22%] pr-[22%]">
          <div className="-rotate-3 border-[3px] border-ink"><ScaledPicture platform="linkedin" design={newDesign("story")} facts={{ ...sample, headline: "The power went. We kept coding.", detail: "A tomato price alert for farmers like my father." }} /></div>
          <div className="absolute bottom-0 right-0 w-[52%] rotate-4 border-[3px] border-ink"><ScaledPicture platform="x" design={newDesign("bubble")} facts={{ ...sample, headline: "The power left. We didn’t.", detail: "Finished on phone batteries." }} /></div>
        </div>
        <figcaption className="mt-4 text-lg">Examples, with a made-up person.</figcaption>
      </figure>
    </div>
  );
}
