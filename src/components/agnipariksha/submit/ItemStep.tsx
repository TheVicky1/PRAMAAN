"use client";

import { useEffect, useState } from "react";
import { ActionBar } from "@/components/app/ActionBar";
import { PRIMARY } from "@/components/organiser/ui";
import { RecordButton } from "@/components/participate/RecordButton";
import { DualTitle, LINK, Notice } from "@/components/participate/ui";
import { MAX_NAME_LENGTH, REQUIRED_SLOT, VOLUNTEER_ITEMS, spellingProblem } from "@/lib/agnipariksha/items";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE, type LanguageCode } from "@/types/pramaan";
import { ActionLabel } from "./ActionLabel";
import { answerProblem, isBlank, type Answer } from "./draft";
import { itemLabel, sentenceFor } from "./sentences";
import { SpeakField } from "./SpeakField";

const AIM_SECONDS = 5;
const MAX_MS = 15_000;

function Playback({ audio }: { audio: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(audio);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [audio]);
  return url ? <audio controls src={url} aria-label="Your recording" className="w-full" /> : null;
}

export function ItemStep({ index, language, answer, onChange, onNext, onSkip }: {
  index: number;
  language: LanguageCode;
  answer: Answer;
  onChange: (change: Partial<Answer>) => void;
  onNext: () => void;
  /** Forgets this answer and moves on. */
  onSkip: () => void;
}) {
  const { slot, itemType, title } = VOLUNTEER_ITEMS[index];
  const { englishName } = LANGUAGE_BY_CODE[language];
  const [recording, setRecording] = useState(false);
  const [listening, setListening] = useState<"english" | "native" | null>(null);
  const [again, setAgain] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const spelled = spellingProblem(answer.expectedEn, answer.expectedNative, language) === null;
  const required = slot === REQUIRED_SLOT;

  const next = () => {
    if (!required && isBlank(answer)) return onSkip();
    const found = answerProblem(answer, language);
    setProblem(found);
    if (!found) onNext();
  };
  const type = (change: Partial<Answer>) => {
    setProblem(null);
    onChange(change);
  };

  return (
    <div className="fill flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-x-14">
      <div className="space-y-6">
      <div>
        <DualTitle native={itemLabel(slot, language)} english={title} language={language} />
        {itemType === "parent_name" && <p className="mt-3 text-lg leading-snug">Only add this if they are happy with it. We never publish it.</p>}
        {itemType === "address" && <p className="mt-3 text-lg leading-snug">Just the name. Leave out your house number and PIN code. We never publish it.</p>}
      </div>

      <SpeakField id="spelling-en" speakLanguage="en-IN" busy={recording || listening === "native"} onListening={(on) => setListening(on ? "english" : null)} label="In English letters" maxLength={MAX_NAME_LENGTH} autoComplete="off" autoCapitalize="words" spellCheck={false} readOnly={recording} value={answer.expectedEn} onText={(expectedEn) => type({ expectedEn })} />
      <div>
        <SpeakField id="spelling-native" speakLanguage={language} busy={recording || listening === "english"} onListening={(on) => setListening(on ? "native" : null)} label={`In ${englishName}`} hint="Spell it the way you write it yourself. Please don't copy it from a translation app." lang={htmlLang(language)} maxLength={MAX_NAME_LENGTH} autoComplete="off" spellCheck={false} readOnly={recording} value={answer.expectedNative} onText={(expectedNative) => type({ expectedNative })} />
        <details className="mt-2">
          <summary className={`cursor-pointer ${LINK}`}>How do I type in {englishName}?</summary>
          <ul className="mt-2 space-y-1.5 text-lg leading-snug">
            <li>Android: open Gboard settings, then Languages, then Add keyboard, and choose {englishName}.</li>
            <li>iPhone: open Settings, General, Keyboard, Keyboards, then Add New Keyboard, and choose {englishName}.</li>
            <li>Then hold the globe key or the space bar to switch.</li>
          </ul>
        </details>
      </div>

      </div>

      <div className="flex flex-col gap-6 max-lg:contents">
      <div className="hand-drawn flex flex-col justify-center gap-4 bg-white p-5 sm:p-7 lg:grow">
      {spelled && !listening && (!answer.audio || again) && (
        <div className="text-center">
          <p className="text-lg"><ActionLabel id="sayThis" language={language} /></p>
          <p lang={htmlLang(language)} className="mt-2 mb-2 font-native text-2xl font-bold leading-normal wrap-anywhere">{sentenceFor(slot, answer.expectedNative, language)}</p>
          <RecordButton
            language={language}
            aimSeconds={AIM_SECONDS}
            maxMs={MAX_MS}
            onActive={setRecording}
            onRecorded={(audio) => { setAgain(false); type({ audio }); }}
          />
        </div>
      )}
      {!spelled && !answer.audio && <p className="text-center text-xl text-ink-soft">Fill both boxes, then you can record it.</p>}
      {answer.audio && !again && (
        <div>
          <p className="text-lg font-semibold">Listen to your recording</p>
          <div className="mt-2"><Playback audio={answer.audio} /></div>
          {spelled && <button type="button" onClick={() => setAgain(true)} className={LINK}>Record again</button>}
        </div>
      )}

      </div>
      {!recording && (
        <ActionBar>
          {problem && <Notice>{problem}</Notice>}
          <div className="flex items-center gap-x-6">
          <button type="button" onClick={next} className={`${PRIMARY} grow`}><ActionLabel id="next" language={language} /></button>
          {!required && <button type="button" onClick={onSkip} className={LINK}>{isBlank(answer) ? "Skip" : "Remove and skip"}</button>}
          </div>
        </ActionBar>
      )}
      </div>
    </div>
  );
}
