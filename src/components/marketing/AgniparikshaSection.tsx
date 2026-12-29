"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ClipButton } from "@/components/agnipariksha/ClipButton";
import { ADD_YOUR_NAME, SCOREBOARD } from "@/components/app/platform-links";
import { JUDGE_CLIPS } from "./judge-clips";

const TESTS = [
  { name: "Hear", what: "You say it. AI writes it down." },
  { name: "Read", what: "AI reads it from a letter." },
  { name: "Write", what: "AI writes it in your script." },
  { name: "Say", what: "AI says it. You decide." },
] as const;

const VERDICT = "flex items-center justify-center gap-2 rounded-lg border-2 border-ink px-4 py-2.5 text-lg font-semibold transition-colors enabled:hover:bg-signal disabled:cursor-not-allowed disabled:border-ink/30 disabled:text-ink-soft aria-pressed:bg-ink aria-pressed:text-white enabled:aria-pressed:hover:bg-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink";

/** Compares the visitor's answer with the automatic check. */
export function outcome(accepted: boolean, passed: boolean) {
  if (accepted === passed) return "It agrees with you.";
  return passed
    ? "It passed this clip. When a name’s owner says no and the check says yes, we count it. That is the Gap Number."
    : "It marked this clip wrong. In Agnipariksha, the name’s owner has the last word.";
}

function Judge() {
  const [id, setId] = useState<(typeof JUDGE_CLIPS)[number]["id"]>("asha-latest");
  const [heard, setHeard] = useState(false);
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const clip = JUDGE_CLIPS.find((item) => item.id === id)!;

  return (
    <div className="hand-drawn mx-auto w-full max-w-[36rem] overflow-hidden bg-white text-ink">
      <fieldset className="border-b-[2.5px] border-ink bg-signal px-5 py-3 sm:px-7">
        <legend className="sr-only">Choose a clip to judge</legend>
        <div className="flex flex-wrap gap-2">
          {JUDGE_CLIPS.map((item) => (
            <label key={item.id} className="cursor-pointer rounded-lg border-2 border-ink/50 px-3 py-1 text-lg font-semibold transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink">
              <input type="radio" name="judge-clip" value={item.id} checked={item.id === id} onChange={() => { setId(item.id); setHeard(false); setAccepted(null); }} className="sr-only" />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="px-5 py-5 sm:px-7 lg:py-[2.6svh]">
        <p className="text-lg text-ink-soft">Suppose this is your name</p>
        <p lang="hi" className="font-native text-[clamp(1.9rem,5svh,3rem)] font-bold leading-[1.35]">{clip.native}</p>
        <p className="text-xl font-medium">{clip.name}</p>
        <div className="mt-4">
          <ClipButton key={clip.id} src={clip.src} label="Hear AI say it" onHeard={() => setHeard(true)} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" disabled={!heard} aria-pressed={accepted === true} onClick={() => setAccepted(true)} className={VERDICT}>
            <Check aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.75} />
            That&rsquo;s right
          </button>
          <button type="button" disabled={!heard} aria-pressed={accepted === false} onClick={() => setAccepted(false)} className={VERDICT}>
            <X aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.75} />
            That&rsquo;s wrong
          </button>
        </div>
        <div aria-live="polite" className="mt-4 min-h-[13.5em] border-t-2 border-dashed border-ink/30 pt-3 text-lg leading-normal sm:min-h-[10.5em]">
          {accepted === null ? (
            <p className="text-ink-soft">{heard ? "Was that the name?" : "Listen first, then decide."}</p>
          ) : (
            <>
              <p>
                The automatic check heard <strong lang="hi" className="font-native">{clip.heard}</strong>. {outcome(accepted, clip.passed)}
              </p>
              <p className="mt-2 text-ink-soft">{clip.fix}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The third layer: a public test of AI on Indian names, judged by the people who own them. */
export function AgniparikshaSection() {
  return (
    <section id="agnipariksha" aria-labelledby="agnipariksha-heading" className="screen grid content-center gap-x-[5vw] gap-y-10 overflow-hidden bg-night px-5 py-14 font-brand text-cream sm:px-[5vw] lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-6">
      <div>
        <h2 id="agnipariksha-heading" className="font-display text-[clamp(2.4rem,min(5.4vw,10.5svh),6.2rem)] leading-[1.04] text-balance">
          Agnipariksha puts AI on trial
        </h2>
        <p className="mt-[2.4svh] max-w-[48ch] text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">
          It means trial by fire. AI faces four tests on real Indian names, and
          the judge is the one person who knows the answer: the name&rsquo;s owner.
        </p>
        <dl className="mt-[3.2svh] grid max-w-[44rem] gap-x-8 sm:grid-cols-2">
          {TESTS.map(({ name, what }) => (
            <div key={name} className="border-t-2 border-cream/30 py-2.5 lg:py-[1.4svh]">
              <dt className="font-display text-[clamp(1.4rem,3.6svh,2.1rem)] leading-tight text-signal">{name}</dt>
              <dd className="text-lg leading-snug">{what}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-[2svh] max-w-[52ch] text-lg leading-normal">
          Pick a better spelling when AI gets it wrong, and PRAMAAN uses it to say your name from then on.
        </p>
        <div className="mt-[3svh] flex flex-wrap gap-3">
          <Link href={ADD_YOUR_NAME} className="hand-drawn bg-signal px-7 py-2.5 text-lg font-semibold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
            Test your name
          </Link>
          <Link href={SCOREBOARD} className="hand-drawn bg-white px-7 py-2.5 text-lg font-semibold text-ink hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
            See the scores
          </Link>
        </div>
      </div>
      <Judge />
    </section>
  );
}
