"use client";

import { useState } from "react";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import type { PublicEvent } from "@/lib/events/public-event";
import { htmlLang } from "@/lib/languages";
import { detailFields, missingLabels, shownCard, type Draft, type Edits } from "./flow";
import { LetterUpload } from "./LetterUpload";
import { phrase } from "./phrases";
import { RecordButton } from "./RecordButton";
import { TypeForm } from "./TypeForm";
import { Bilingual, LINK, StepTitle, WIDE } from "./ui";

const TITLES = { check: "checkBadge", speak: "sayWhatToChange", type: "typeCorrection" } as const;

export function CheckStep({ event, draft, fromPost = false, playing, loadingSound, soundFailed, onHear, onTap, onChange, onConfirm, onCorrection, onType, onLetter, onRestart }: {
  event: PublicEvent;
  draft: Draft;
  /** The name came with a post they made, so they never said it for this badge. */
  fromPost?: boolean;
  playing: boolean;
  loadingSound: boolean;
  soundFailed: boolean;
  onHear: () => void;
  onTap: () => void;
  /** Runs before the badge is changed. A failed send must not be repeated with the old details. */
  onChange: () => void;
  onConfirm: () => void;
  onCorrection: (audio: File) => void;
  onType: (edits: Edits) => void;
  onLetter: (file: File) => void;
  onRestart: () => void;
}) {
  const [mode, setMode] = useState<"check" | "speak" | "type">("check");
  const change = (next: "speak" | "type") => {
    onChange();
    setMode(next);
  };
  const card = shownCard(draft);
  const language = card.languageCode;
  const lang = htmlLang(language);
  const details = detailFields(event.themeConfig.fields);
  const missing = missingLabels(card, details);
  const hasName = card.fullNameEn.trim() !== "";

  const speakButton = (style: string) => (
    <button type="button" onClick={() => change("speak")} className={`${style} ${WIDE}`}><Bilingual id="speakCorrection" language={language} /></button>
  );

  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
      <div>
        <StepTitle key={mode} id={TITLES[mode]} language={language} />
        {/* On a phone the badge would push the record button and the form off the screen. */}
        <div className={`mt-6 ${mode === "check" ? "" : "hidden md:block"}`}><BadgePreview event={event} issuerName={event.issuerName} holder={card} /></div>
      </div>

      <div className="space-y-5 md:pt-6">
        {mode === "type" && (
          <TypeForm card={card} details={details} onClose={() => setMode("check")} onSave={(edits) => { onType(edits); setMode("check"); }} />
        )}

        {mode === "speak" && (
          <>
            <p className="text-xl leading-snug">For example, &ldquo;My college is NIT Surathkal, not NIT Surat.&rdquo;</p>
            <RecordButton language={language} onTap={onTap} onRecorded={onCorrection} />
            <button type="button" onClick={() => setMode("check")} className={LINK}>Go back</button>
          </>
        )}

        {mode === "check" && (
          <>
            {fromPost && <p className="text-xl leading-snug">We took your name from your post, so you don’t have to say it again.</p>}
            {draft.readBackText && (
              <div className="border-l-[6px] border-signal pl-4">
                <p lang={lang} className="font-native text-xl leading-relaxed wrap-anywhere">{draft.readBackText}</p>
                {(draft.readBackAudio || draft.readBackToken) && (
                  <button type="button" onClick={onHear} disabled={loadingSound} aria-pressed={playing} className={`mt-3 ${SECONDARY}`}>
                    {loadingSound ? "Getting the sound" : playing ? "Stop" : <><span lang={lang} className="font-native">{phrase("hearIt", language).native}</span> Hear it</>}
                  </button>
                )}
                {soundFailed && <p role="status" className="mt-2 text-lg text-ink-soft">The sound did not load. Your badge is fine. Tap Hear it to try again.</p>}
              </div>
            )}

            {draft.letter && <p role="status" className="text-xl leading-snug">{draft.letter}</p>}

            {missing.length > 0 && (
              <div className="text-xl leading-snug">
                <p className="font-semibold">Still missing: {missing.join(", ")}</p>
                <p className="mt-1 text-lg text-ink-soft">
                  {hasName ? "Speak or type it now, or send the badge as it is and the organiser will check." : "A badge needs a name. Speak or type it."}
                </p>
              </div>
            )}

            <div className="space-y-3">
              {hasName && <button type="button" onClick={onConfirm} className={`${PRIMARY} ${WIDE}`}><Bilingual id="looksGood" language={language} /></button>}
              {speakButton(hasName ? SECONDARY : PRIMARY)}
              <button type="button" onClick={() => change("type")} className={`${SECONDARY} ${WIDE}`}><Bilingual id="typeCorrection" language={language} /></button>
            </div>

            {draft.source === "voice" && hasName && (
              <div className="border-t-2 border-line pt-5">
                <p className="mb-3 text-lg leading-snug">Have an admission letter? Add it and we compare the name on it with yours.</p>
                <LetterUpload onTap={onTap} onChosen={onLetter}>Add my letter</LetterUpload>
              </div>
            )}
            <button type="button" onClick={onRestart} className={LINK}>Start again</button>
          </>
        )}
      </div>
    </div>
  );
}
