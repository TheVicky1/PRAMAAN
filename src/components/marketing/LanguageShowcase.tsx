"use client";

import { useState } from "react";
import {
  LANGUAGE_BY_CODE,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from "@/types/pramaan";
import { LANGUAGE_SAMPLES } from "./language-samples";
import { tiltHandlers } from "./tilt";
import { SAMPLE_QR_PATH, SAMPLE_QR_SIZE } from "./sample-qr";

/** HTML wants the ISO tag for Odia; "od" is only Sarvam's code. */
const htmlLang = (code: LanguageCode) => (code === "od-IN" ? "or" : code.slice(0, 2));

function SampleBadge({ code }: { code: LanguageCode }) {
  const sample = LANGUAGE_SAMPLES[code];

  return (
    <div className="relative w-[19rem] transform-3d sm:w-[21rem] lg:w-[min(27vw,47svh)]">
      <div className="flex flex-col overflow-hidden rounded-2xl border-[3px] border-ink bg-white text-ink backface-hidden">
        <div className="relative border-b-[3px] border-ink bg-signal px-6 pb-3 pt-3">
          <div aria-hidden="true" className="mx-auto mb-2 h-3 w-16 rounded-full border-[2.5px] border-ink bg-geru" />
          <p className="font-display text-2xl leading-tight">Sangam Tech Fest</p>
          <p>12 to 14 February 2027</p>
        </div>
        <div aria-hidden="true" className="h-7 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />

        <div className="px-6 pt-3">
          <p lang={htmlLang(code)} className="font-native text-[2.4rem] font-bold leading-[1.35] sm:text-[2.65rem] lg:text-[min(3.6vw,6.4svh)]">
            <span className="block whitespace-nowrap">{sample.nameNative[0]}</span>
            <span className="block whitespace-nowrap">{sample.nameNative[1]}</span>
          </p>
          <p className="mt-2 text-xl font-medium text-ink-soft lg:text-2xl">
            {sample.nameEn.join(" ")}
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between border-t-2 border-dashed border-ink/30 px-6 py-4">
          <dl className="space-y-2.5 leading-tight">
            <div>
              <dt className="text-ink-soft">Role</dt>
              <dd className="text-lg font-semibold">{sample.role}</dd>
            </div>
            <div>
              <dt className="text-ink-soft">From</dt>
              <dd className="text-lg font-semibold">{sample.city}</dd>
            </div>
          </dl>
          <svg
            viewBox={`0 0 ${SAMPLE_QR_SIZE} ${SAMPLE_QR_SIZE}`}
            role="img"
            aria-label="Sample QR code"
            shapeRendering="crispEdges"
            className="size-24 fill-ink lg:size-[min(7rem,14svh)]"
          >
            <path d={SAMPLE_QR_PATH} />
          </svg>
        </div>
        <p className="-mt-1 px-6 pb-3 text-ink-soft">Issued by Sangam Tech Fest</p>
      </div>

      {/* The back of the badge, seen only while it spins. */}
      <div aria-hidden="true" className="absolute inset-0 grid rotate-y-180 place-items-center rounded-2xl border-[3px] border-ink bg-signal text-ink backface-hidden">
        <span className="font-display text-4xl">PRAMAAN</span>
      </div>
    </div>
  );
}

export function LanguageShowcase() {
  const [code, setCode] = useState<LanguageCode>("mr-IN");
  // Counts changes so the badge swings on a switch, but not on first load.
  const [switches, setSwitches] = useState(0);
  const sample = LANGUAGE_SAMPLES[code];

  return (
    <section
      id="languages"
      aria-labelledby="languages-heading"
      {...tiltHandlers}
      className="screen flex flex-col overflow-hidden bg-geru font-brand text-cream"
    >
      {/* The same printed border as the cloth on the registration desk. */}
      <div aria-hidden="true" className="relative z-10 h-10 shrink-0 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />
      {/* The language's own name, painted across the wall behind the badge. */}
      <p key={code} aria-hidden="true" className="pointer-events-none absolute -bottom-[4svh] right-[-1vw] hidden whitespace-nowrap font-native text-[min(30vw,56svh)] font-bold leading-[1.3] text-black/10 lg:block">
        {LANGUAGE_BY_CODE[code].nativeName}
      </p>
      <div className="relative grid grow gap-x-[4vw] px-5 sm:px-[5vw] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="pt-14 lg:flex lg:flex-col lg:justify-center lg:py-6">
          <h2
            id="languages-heading"
            className="max-w-[15ch] font-display text-[clamp(2.6rem,min(6vw,11.6svh),7rem)] leading-[1.03] text-balance"
          >
            Your name, in the script you grew up with
          </h2>
          <p className="mt-[2.4svh] max-w-[52ch] text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">
            Speak in any of ten Indian languages. Your badge carries your name
            in English and in your own script, and reads it back to you before
            anything is issued.
          </p>

          <fieldset className="mt-[3.4svh]">
            <legend className="mb-3 text-base font-semibold">
              Pick a language to see its badge
            </legend>
            <div className="flex flex-wrap gap-2 sm:grid sm:grid-cols-5">
              {SUPPORTED_LANGUAGES.map((language) => (
                <label
                  key={language.code}
                  className="cursor-pointer rounded-lg border-2 border-cream/45 px-3 py-1.5 transition-colors sm:py-[1.1svh] lg:px-4 hover:border-cream has-checked:border-ink has-checked:bg-signal has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cream"
                >
                  <input
                    type="radio"
                    name="showcase-language"
                    value={language.code}
                    checked={code === language.code}
                    onChange={() => {
                      setCode(language.code);
                      setSwitches((count) => count + 1);
                    }}
                    className="sr-only"
                  />
                  <span className="block font-native text-lg font-semibold lg:text-[clamp(1rem,min(2.8svh,1.55vw),1.6rem)] leading-snug">
                    {language.nativeName}
                  </span>
                  <span className="sr-only leading-snug sm:not-sr-only sm:block sm:text-sm sm:opacity-85">
                    {language.englishName}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <p aria-live="polite" className="mt-[2.8svh] min-h-[3.25em] max-w-[52ch] text-lg leading-relaxed">
            <span className="sr-only">
              Showing the {LANGUAGE_BY_CODE[code].englishName} badge.{" "}
            </span>
            At a registration desk, <strong className="font-semibold">{sample.nameEn[0]}</strong>{" "}
            easily becomes {sample.misspellings[0]} or {sample.misspellings[1]}.
          </p>
        </div>

        <div className="flex justify-center perspective-[1400px] pb-14 pt-8 lg:pb-0 lg:pt-0">
          <div
            key={switches}
            className={`transform-3d ${switches > 0 ? "motion-safe:animate-badge-spin" : ""}`}
          >
            <div className="tilt flex origin-top flex-col items-center transform-3d">
            {/* The lanyard hangs from the painted border on desktop. */}
            <div aria-hidden="true" className="hidden h-[9svh] w-8 border-x-[3px] border-ink bg-signal lg:block" />
            <div aria-hidden="true" className="-mb-6 hidden h-12 w-4 rounded-b-md border-[2.5px] border-ink bg-[#8a86a3] lg:block" />
            <SampleBadge code={code} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
