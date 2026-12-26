"use client";

import { useState } from "react";
import { fieldLabel } from "@/components/organiser/badge-designs";
import type { LanguageCode } from "@/types/pramaan";
import { LetterUpload } from "./LetterUpload";
import { RecordButton } from "./RecordButton";
import { Bilingual, LINK, StepTitle } from "./ui";

export function SpeakStep({ language, details, onTap, onRecorded, onLetter, onChangeLanguage }: {
  language: LanguageCode;
  details: string[];
  onTap: () => void;
  onRecorded: (audio: File) => void;
  onLetter: (file: File) => void;
  /** Missing when the organiser fixed the language. */
  onChangeLanguage?: () => void;
}) {
  const [recording, setRecording] = useState(false);
  return (
    <>
      <StepTitle id="sayThis" language={language} />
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
      {onChangeLanguage && !recording && <button type="button" onClick={onChangeLanguage} className={`mt-3 ${LINK}`}>Change language</button>}
    </>
  );
}
