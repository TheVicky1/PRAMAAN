"use client";

import { useState } from "react";
import { FOCUS, TextField } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import { htmlLang } from "@/lib/languages";
import { ANSWER_LIMIT } from "@/lib/post/posts";
import { isIn, type SpokenName } from "@/lib/post/names";
import type { LanguageCode } from "@/types/pramaan";
import { Heading } from "./Heading";
import { Mic } from "./Mic";
import { NameTags } from "./NameTags";
import { TypeBox } from "./TalkStep";

const TOGGLE = `rounded-sm text-lg font-semibold underline underline-offset-4 disabled:opacity-60 ${FOCUS}`;

export function QuestionStep({ said, question, language, busy, problem, speaking, names, name, eventName, onSaid, onFixName, onName, onEventName, onProblem, onTap, onAnswer }: {
  said: string;
  /** Empty when Sarvam had none. */
  question: string;
  language: LanguageCode;
  busy: boolean;
  problem: string | null;
  speaking: boolean;
  /** Everyone and everything else they named. */
  names: SpokenName[];
  /** Null when the badge or the event page already says it. */
  name: string | null;
  eventName: string | null;
  onSaid: (text: string) => void;
  onFixName: (heard: string, typed: string) => void;
  onName: (text: string) => void;
  onEventName: (text: string) => void;
  onProblem: (message: string | null) => void;
  onTap: () => void;
  onAnswer: (given: File | string | null) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const mayGoOn = said.trim().length > 0;
  // Editing the story can take a name out of it.
  const inStory = names.filter(({ heard }) => isIn(said, heard));
  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[1.25fr_1fr]">
      {inStory.length > 0 && <div className="lg:col-span-2"><NameTags names={inStory} language={language} busy={busy} onFix={onFixName} /></div>}
      <section>
        <p className="text-xl font-semibold">{speaking ? "Sarvam is asking you" : "One question"}</p>
        <div className="mt-2">
          {question ? <Heading native lang={htmlLang(language)}>{question}</Heading> : <Heading>What was the hardest part?</Heading>}
        </div>
        <div className="mt-9 flex max-w-[32rem] flex-col items-center gap-5 sm:items-start">
          {typing
            ? <TypeBox id="post-second" label="Your answer" busy={busy || !mayGoOn} button="Make my posts" text={typed} onText={setTyped} onSend={onAnswer} />
            : <Mic language={language} label="Tap to answer" busy={busy || !mayGoOn} onTap={onTap} onRecorded={onAnswer} onProblem={onProblem} />}
          <p role="status" className={busy ? "text-xl font-semibold" : "sr-only"}>{busy ? "Getting your posts ready…" : ""}</p>
          {problem && <Notice>{problem}</Notice>}
          {!mayGoOn && <p className="text-lg font-semibold">Write what happened first, in the box “What I heard”.</p>}
          {!busy && (
            <p className="flex flex-wrap gap-x-7 gap-y-2">
              <button type="button" onClick={() => { onProblem(null); setTyping(!typing); }} className={TOGGLE}>{typing ? "I’ll talk instead" : "I’d rather type"}</button>
              <button type="button" disabled={!mayGoOn} onClick={() => onAnswer(null)} className={TOGGLE}>Skip this</button>
            </p>
          )}
        </div>
      </section>
      <section aria-labelledby="heard" className="space-y-5 self-start rounded-2xl border-[3px] border-ink bg-white p-5 sm:p-7">
        <h2 id="heard" className="font-display text-3xl">What I heard</h2>
        <div>
          <label htmlFor="heard-text" className="text-lg font-semibold">Fix anything that’s wrong</label>
          <textarea id="heard-text" rows={5} maxLength={ANSWER_LIMIT} value={said} disabled={busy} onChange={(change) => onSaid(change.target.value)} className={`mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 font-native text-lg ${FOCUS}`} />
        </div>
        {name !== null && <TextField id="post-name" label="Your name" hint="It goes on the picture, in both scripts." autoComplete="name" maxLength={80} disabled={busy} value={name} onChange={(change) => onName(change.target.value)} />}
        {eventName !== null && <TextField id="post-event" label="Event" maxLength={100} disabled={busy} value={eventName} onChange={(change) => onEventName(change.target.value)} />}
      </section>
    </div>
  );
}
