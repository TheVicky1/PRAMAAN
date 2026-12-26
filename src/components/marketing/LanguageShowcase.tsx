"use client";

import { useState } from "react";
import {
  LANGUAGE_BY_CODE,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from "@/types/pramaan";
import { LANGUAGE_SAMPLES } from "./language-samples";
import { SAMPLE_QR_PATH, SAMPLE_QR_SIZE } from "./sample-qr";

/** HTML wants the ISO tag for Odia; "od" is only Sarvam's code. */
const htmlLang = (code: LanguageCode) => (code === "od-IN" ? "or" : code.slice(0, 2));

function SampleBadge({ code }: { code: LanguageCode }) {
  const sample = LANGUAGE_SAMPLES[code];

  return (
    <div className="relative w-[19rem] transform-3d sm:w-[21rem] lg:w-[23.5rem]">
      <div className="flex flex-col overflow-hidden rounded-2xl border-[3px] border-ink bg-white text-ink backface-hidden">
        <div className="relative border-b-[3px] border-ink bg-signal px-6 pb-4 pt-4">
          <div aria-hidden="true" className="mx-auto mb-3 h-3 w-16 rounded-full border-[2.5px] border-ink bg-geru" />
          <p className="font-display text-2xl leading-tight">Sangam Tech Fest</p>
          <p>12 to 14 February 2027</p>
        </div>
        <div aria-hidden="true" className="h-7 bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x" />

        <div className="px-6 pt-3">
          <p lang={htmlLang(code)} className="font-native text-[2.4rem] font-bold leading-[1.35] sm:text-[2.65rem] lg:text-[3.2rem]">
            <span className="block whitespace-nowrap">{sample.nameNative[0]}</span>
            <span className="block whitespace-nowrap">{sample.nameNative[1]}</span>
          </p>
          <p className="mt-2 text-xl font-medium text-ink-soft lg:text-2xl">
            {sample.nameEn.join(" ")}
          </p>
        </div>

        <div className="mt-5 flex items-end justify-between border-t-2 border-dashed border-ink/30 px-6 py-5">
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
            className="size-24 fill-ink lg:size-28"
          >
            <path d={SAMPLE_QR_PATH} />
          </svg>
        </div>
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
      className="overflow-hidden bg-geru font-brand text-cream"
    >
      {/* The same printed border as the cloth on the registration desk. */}
      <div aria-hidden="true" className="h-10 bg-[url(/art/border.svg)] bg-repeat-x" />
      <div className="mx-auto grid max-w-6xl gap-x-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr]">
        <div className="pt-16 lg:pt-24">
          <h2
            id="languages-heading"
            className="max-w-[15ch] font-display text-[2.9rem] leading-[1.05] text-balance sm:text-[4.25rem]"
          >
            Your name, in the script you grew up with
          </h2>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
            Speak in any of ten Indian languages. Your badge carries your name
            in English and in your own script, and reads it back to you before
            anything is issued.
          </p>

          <fieldset className="mt-10">
            <legend className="mb-3 text-base font-semibold">
              Pick a language to see its badge
            </legend>
            <div className="flex flex-wrap gap-2 sm:grid sm:grid-cols-5">
              {SUPPORTED_LANGUAGES.map((language) => (
                <label
                  key={language.code}
                  className="cursor-pointer rounded-lg border-2 border-cream/45 px-3 py-1.5 transition-colors sm:py-2 hover:border-cream has-checked:border-ink has-checked:bg-signal has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cream"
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
                  <span className="block font-native text-lg font-semibold leading-snug">
                    {language.nativeName}
                  </span>
                  <span className="sr-only leading-snug sm:not-sr-only sm:block sm:text-sm sm:opacity-85">
                    {language.englishName}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex justify-center perspective-[1400px] pb-10 pt-8 lg:row-span-2 lg:pb-24 lg:pt-0">
          <div
            key={switches}
            className={`flex origin-top flex-col items-center transform-3d ${switches > 0 ? "motion-safe:animate-badge-spin" : ""}`}
          >
            {/* The lanyard hangs from the painted border on desktop. */}
            <div aria-hidden="true" className="hidden h-20 w-8 border-x-[3px] border-ink bg-signal lg:block" />
            <div aria-hidden="true" className="-mb-6 hidden h-12 w-4 rounded-b-md border-[2.5px] border-ink bg-[#8a86a3] lg:block" />
            <SampleBadge code={code} />
          </div>
        </div>

        <p aria-live="polite" className="max-w-[52ch] min-h-[calc(3.25em+5rem)] pb-20 text-lg leading-relaxed lg:min-h-[calc(3.25em+9rem)] lg:pb-28 lg:pt-8">
          <span className="sr-only">
            Showing the {LANGUAGE_BY_CODE[code].englishName} badge.{" "}
          </span>
          At a registration desk, <strong className="font-semibold">{sample.nameEn[0]}</strong>{" "}
          easily becomes {sample.misspellings[0]} or {sample.misspellings[1]}.
        </p>
      </div>
    </section>
  );
}
