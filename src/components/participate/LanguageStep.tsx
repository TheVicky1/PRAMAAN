import { FOCUS } from "@/components/organiser/ui";
import { htmlLang } from "@/lib/languages";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";

export function LanguageStep({ eventName, hostName, ready = true, onChoose }: {
  eventName: string;
  hostName?: string;
  /** False until the phone has been asked which language it already knows. */
  ready?: boolean;
  onChoose: (language: LanguageCode) => void;
}) {
  return (
    <>
      <h1 className="font-display text-[clamp(2.25rem,9vw,3.5rem)] leading-tight wrap-anywhere">{eventName}</h1>
      {hostName && <p className="mt-1 text-xl leading-snug wrap-anywhere">{hostName}</p>}
      <p className="mt-4 text-xl leading-snug text-ink-soft">Get your badge by speaking. Choose your language to start.</p>
      <ul className={`mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 ${ready ? "" : "invisible"}`}>
        {SUPPORTED_LANGUAGES.map(({ code, nativeName, englishName }) => (
          <li key={code} className="sm:last:col-span-3">
            <button type="button" onClick={() => onChoose(code)} className={`hand-drawn w-full bg-white px-3 py-3 hover:bg-signal ${FOCUS}`}>
              <span lang={htmlLang(code)} className="block font-native text-2xl font-bold leading-normal">{nativeName}</span>
              <span className="block leading-tight">{englishName}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
