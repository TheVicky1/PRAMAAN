"use client";

import { useState } from "react";
import { fieldLabel } from "@/components/organiser/badge-designs";
import type { LanguageCode } from "@/types/pramaan";
import { LanguagePicker } from "./LanguagePicker";
import { LetterUpload } from "./LetterUpload";
import { RecordButton } from "./RecordButton";
import { Bilingual, StepTitle } from "./ui";

export function SpeakStep({ eventName, hostName, language, details, onTap, onRecorded, onLetter, onLanguage }: {
  eventName: string;
  hostName?: string;
  language: LanguageCode;
  details: string[];
  onTap: () => void;
  onRecorded: (audio: File) => void;
  onLetter: (file: File) => void;
  /** Missing when the organiser fixed the language. */
  onLanguage?: (language: LanguageCode) => void;
}) {
  const [recording, setRecording] = useState(false);
  return (
    <>
      {/* For many people this is the first page they see, so it says what the badge is for. */}
      <p className="mb-5 font-display text-2xl leading-tight wrap-anywhere">{eventName}{hostName && <span className="block font-brand text-lg">{hostName}</span>}</p>
      <StepTitle id="sayThis" language={language} />
      {onLanguage && !recording && <div className="mt-5"><LanguagePicker language={language} onLanguage={onLanguage} /></div>}
      {details.length > 0 && <p className="mt-3 text-xl font-semibold wrap-anywhere">{details.map(fieldLabel).join(", ")}</p>}
      <div className="my-6"><RecordButton language={language} onTap={onTap} onRecorded={onRecorded} onActive={setRecording} /></div>
      {/* Opening the file picker hides the page, which would end a recording. */}
      <div hidden={recording}>
        <LetterUpload onTap={onTap} onChosen={onLetter}><Bilingual id="uploadLetter" language={language} /></LetterUpload>
        <p className="mt-2 text-ink-soft">A photo or PDF of your admission letter.</p>
      </div>
      <p className="mt-6 text-ink-soft">
        Your recording or letter is sent to Sarvam AI to read your details. PRAMAAN does not keep it, only the details on your badge.
      </p>
    </>
  );
}
