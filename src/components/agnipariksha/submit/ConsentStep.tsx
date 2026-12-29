"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ActionBar } from "@/components/app/ActionBar";
import { useMe } from "@/components/app/me";
import { FOCUS, PRIMARY } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import { htmlLang } from "@/lib/languages";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";
import { ActionLabel } from "./ActionLabel";
import type { Consent } from "./draft";

function Tick({ checked, onChange, children, ...input }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer gap-3.5 py-2 text-lg leading-snug">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className={`mt-0.5 size-6 shrink-0 accent-peacock ${FOCUS}`} {...input} />
      <span>{children}</span>
    </label>
  );
}

export function ConsentStep({ start, losesAnswers, onStart }: {
  start: Consent & { language: LanguageCode | null };
  /** True when changing to this language would throw answers away. */
  losesAnswers: (language: LanguageCode) => boolean;
  onStart: (consent: Consent, language: LanguageCode) => void;
}) {
  const [picked, setLanguage] = useState(start.language);
  // Someone with a badge has already told us their language.
  const known = useMe()?.languageCode ?? null;
  const language = picked ?? known;
  const [consent, setConsent] = useState<Consent>({
    agreed: start.agreed,
    consentPublishName: start.consentPublishName,
    consentPublishAudio: start.consentPublishAudio,
  });
  // Until the page can react to taps, Start would reload it and lose the choices.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const loses = language !== null && losesAnswers(language);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (language) onStart(consent, language);
  };

  return (
    <form onSubmit={submit} className="fill flex flex-col">
      <fieldset disabled={!ready} className="flex min-w-0 grow flex-col gap-7 lg:grid lg:grid-cols-2 lg:gap-x-14">
        <div className="space-y-7">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,9vw,3.5rem)] leading-tight">Does AI get your name right?</h1>
          <p className="mt-3 text-xl leading-snug">
            Write and say up to 12 names from your life. We test Sarvam AI on them, and later you decide if it says them the way you do. It takes about 8 minutes.
          </p>
        </div>

        <fieldset>
          <legend className="text-xl font-semibold">Which language do you write your name in?</legend>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {SUPPORTED_LANGUAGES.map(({ code, nativeName, englishName }) => (
              <label key={code} className="hand-drawn cursor-pointer bg-white px-3 py-2.5 text-center hover:bg-cream has-checked:bg-signal has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt">
                <input type="radio" name="language" value={code} required checked={language === code} onChange={() => setLanguage(code)} className="sr-only" />
                <span lang={htmlLang(code)} className="block font-native text-xl font-bold leading-normal">{nativeName}</span>
                <span className="block leading-tight">{englishName}</span>
              </label>
            ))}
          </div>
        </fieldset>

        </div>

        <div className="flex flex-col gap-6 max-lg:contents">
        <fieldset>
          <legend className="text-xl font-semibold">What we may do with your answers</legend>
          <p className="mt-1.5 text-lg leading-snug text-ink-soft">
            We store them and send them to Sarvam AI for the test. Leave the last two boxes empty and your answers only count in the totals.
          </p>
          <p className="mt-2 text-lg leading-snug text-ink-soft">
            You can type the names or use a Speak button to fill them in. Speak uses your browser&rsquo;s voice typing, which may send what you say to the browser&rsquo;s maker, such as Google or Apple.
          </p>
          <div className="mt-3">
            <Tick required checked={consent.agreed} onChange={(agreed) => setConsent({ ...consent, agreed })}>I am 18 or older and I agree to take part.</Tick>
            <Tick checked={consent.consentPublishName} onChange={(consentPublishName) => setConsent({ ...consent, consentPublishName })}>
              You may show my name, home town, district, college and school on the public results page. (Optional)
            </Tick>
            <Tick checked={consent.consentPublishAudio} onChange={(consentPublishAudio) => setConsent({ ...consent, consentPublishAudio })}>
              You may publish my recordings of those names. (Optional)
            </Tick>
          </div>
          <p className="mt-3 text-lg leading-snug">
            We never publish your parents&rsquo; names, your area, street or city. If you later choose a better way to say a name, PRAMAAN uses it too. To have everything deleted, ask the person who invited you.
          </p>
        </fieldset>

        {loses && <Notice>Your recordings and spellings are in another language. If you go on, you will need to do them again.</Notice>}
        <ActionBar>
          <button type="submit" className={`${PRIMARY} w-full`}>
            {language ? <ActionLabel id="start" language={language} /> : "Start"}
          </button>
        </ActionBar>
        </div>
      </fieldset>
    </form>
  );
}
