"use client";

import { useState } from "react";
import { fieldLabel } from "@/components/organiser/badge-designs";
import { PRIMARY } from "@/components/organiser/ui";
import type { LanguageCode } from "@/types/pramaan";
import { LanguagePicker } from "./LanguagePicker";
import { LetterUpload } from "./LetterUpload";
import { RecordButton } from "./RecordButton";
import { Bilingual, StepTitle, WIDE } from "./ui";

const PRIVACY = "Your recording or letter is sent to Sarvam AI to read your details. PRAMAAN does not keep it, only the details on your badge.";

export function SpeakStep({ eventName, hostName, language, details, onTap, onRecorded, onLetter, onKeep, onLanguage }: {
  eventName: string;
  hostName?: string;
  language: LanguageCode;
  details: string[];
  onTap: () => void;
  onRecorded: (audio: File) => void;
  onLetter: (file: File) => void;
  /** Goes on with the badge from before, for someone who came back to this step. */
  onKeep?: (() => void) | null;
  /** Missing when the organiser fixed the language. */
  onLanguage?: (language: LanguageCode) => void;
}) {
  const [recording, setRecording] = useState(false);
  return (
    <div className="fill grid gap-5 max-lg:grid-rows-[auto_1fr] lg:grid-cols-2 lg:gap-8">
      <div className="flex flex-col lg:justify-center lg:py-6">
        {/* For many people this is the first page they see, so it says what the badge is for. */}
        <p className="mb-4 font-display text-2xl leading-tight wrap-anywhere">{eventName}{hostName && <span className="block font-brand text-lg">{hostName}</span>}</p>
        <StepTitle id="sayThis" language={language} />
        {details.length > 0 && (
          <ul aria-label="Details to say" className="mt-4 flex flex-wrap gap-2 text-lg font-semibold wrap-anywhere">
            {details.map((field) => <li key={field} className="rounded-lg border-2 border-ink bg-white px-3 py-0.5">{fieldLabel(field)}</li>)}
          </ul>
        )}
        {onLanguage && !recording && <div className="mt-5"><LanguagePicker language={language} onLanguage={onLanguage} /></div>}
        <p className="mt-8 max-w-[52ch] text-ink-soft max-lg:hidden">{PRIVACY}</p>
      </div>

      <div className="hand-drawn flex flex-col items-center justify-center gap-5 bg-white p-5 sm:p-8">
        <RecordButton language={language} onTap={onTap} onRecorded={onRecorded} onActive={setRecording} />
        {/* Opening the file picker hides the page, which would end a recording. */}
        <div hidden={recording} className="w-full max-w-md text-center">
          <LetterUpload onTap={onTap} onChosen={onLetter}><Bilingual id="uploadLetter" language={language} /></LetterUpload>
          <p className="mt-2 text-ink-soft">A photo or PDF of your admission letter.</p>
          {onKeep && <button type="button" onClick={onKeep} className={`mt-3 ${PRIMARY} ${WIDE}`}>Keep the badge I have</button>}
        </div>
      </div>
      <p className="text-ink-soft lg:hidden">{PRIVACY}</p>
    </div>
  );
}
