"use client";

import { ANGLES, ANGLE_NAME, voicesFor, type Angle, type Voice } from "@/lib/post/posts";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE, type LanguageCode } from "@/types/pramaan";
import type { PictureFacts } from "./design";
import { Heading } from "./Heading";
import { draftKey, type Drafts, type Made } from "./made";
import { ScaledPicture } from "./ScaledPicture";

/** Indian scripts need taller lines, or the top of a fourth line shows under the three. */
const TALL = "leading-relaxed";
const RING = "focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-signal";

export function ChooseStep({ drafts, voice, language, factsFor, onVoice, onRetry, onPick }: {
  drafts: Drafts;
  voice: Voice;
  language: LanguageCode;
  factsFor: (made: Made) => PictureFacts;
  onVoice: (voice: Voice) => void;
  onRetry: (angle: Angle) => void;
  onPick: (angle: Angle) => void;
}) {
  const names: Record<Voice, string> = { english: "English", native: LANGUAGE_BY_CODE[language].nativeName, mixed: "Hinglish" };
  const ready = ANGLES.filter((angle) => drafts[draftKey(voice, angle)]?.state === "done").length;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <Heading>{ready < ANGLES.length ? "Writing your posts" : "Which one is you?"}</Heading>
        <fieldset>
          <legend className="text-lg font-semibold max-sm:sr-only">Written in</legend>
          <div className="flex sm:mt-2 flex-wrap gap-2.5">
            {voicesFor(language).map((id) => (
              <label key={id} className="cursor-pointer rounded-lg border-2 border-white px-4 py-1.5 text-lg font-semibold has-checked:border-signal has-checked:bg-signal has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-signal">
                <input type="radio" name="post-voice" checked={voice === id} onChange={() => onVoice(id)} className="sr-only" />
                <span className={id === "native" ? "font-native" : ""}>{names[id]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <p role="status" className="sr-only">{`${ready} of ${ANGLES.length} posts ready`}</p>
      <ul className="-mx-5 mt-5 flex lg:my-auto lg:pt-5 snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pb-4 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-7 lg:overflow-visible lg:px-0">
        {ANGLES.map((angle) => {
          const draft = drafts[draftKey(voice, angle)];
          const made = draft?.state === "done" ? draft.history.now : null;
          return (
            <li key={angle} className="w-[62vw] max-w-[19rem] shrink-0 snap-start lg:mx-auto lg:w-full lg:max-w-[max(13rem,calc((100svh-32rem)*0.8))]">
              {made ? (
                <>
                  <button type="button" onClick={() => onPick(angle)} aria-label={`Use this one: ${ANGLE_NAME[angle]}. ${made.text.headline}`} className={`block w-full animate-post-turn cursor-pointer text-left transition-transform duration-200 hover:-translate-y-1.5 motion-reduce:animate-none motion-reduce:transition-none ${RING}`}>
                    <span aria-hidden="true" inert className="block"><ScaledPicture platform="linkedin" design={made.design} facts={factsFor(made)} /></span>
                    <span className="mt-3 block font-display text-3xl text-signal">{ANGLE_NAME[angle]}</span>
                    <span lang={voice === "native" ? htmlLang(language) : undefined} className={`mt-1 line-clamp-3 max-sm:line-clamp-2 font-native text-lg ${voice === "native" ? TALL : "leading-snug"}`}>{made.text.linkedin}</span>
                    <span className="mt-3 inline-block rounded-lg bg-white px-5 py-2 text-lg font-semibold text-ink">Use this one</span>
                  </button>
                  {draft?.state === "done" && draft.own && (
                    <p className="mt-3 text-lg leading-snug">Sarvam couldn’t write this one, so it uses your own words. <button type="button" onClick={() => onRetry(angle)} className={`font-semibold underline underline-offset-4 ${RING}`}>Try again</button></p>
                  )}
                </>
              ) : (
                <>
                  <div className="grid aspect-[4/5] animate-pulse place-items-center bg-white/12 motion-reduce:animate-none"><span className="text-lg">Writing…</span></div>
                  <p className="mt-4 font-display text-3xl text-signal">{ANGLE_NAME[angle]}</p>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
