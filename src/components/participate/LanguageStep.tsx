import Image from "next/image";
import { FOCUS } from "@/components/organiser/ui";
import { htmlLang } from "@/lib/languages";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";

export function LanguageStep({ eventName, hostName, ready = true, chosen = null, onChoose }: {
  eventName: string;
  hostName?: string;
  /** False until the phone has been asked which language it already knows. */
  ready?: boolean;
  /** The language they had before they came back to this step. */
  chosen?: LanguageCode | null;
  onChoose: (language: LanguageCode) => void;
}) {
  return (
    <div className="fill grid gap-5 max-lg:grid-rows-[auto_1fr] lg:grid-cols-[2fr_3fr] lg:gap-8">
      <div className="flex flex-col hand-drawn-lg lg:overflow-hidden lg:bg-signal">
        <div className="lg:p-8">
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-tight wrap-anywhere">{eventName}</h1>
          {hostName && <p className="mt-1 text-xl leading-snug wrap-anywhere">{hostName}</p>}
          <p className="mt-3 text-xl leading-snug">Get your badge by speaking. Choose your language to start.</p>
        </div>
        <div className="relative grow border-t-[2.5px] border-ink max-lg:hidden">
          <Image src="/art/campus-microphone.webp" alt="" fill sizes="(min-width: 1024px) 40vw, 1px" quality={90} className="object-cover" />
        </div>
      </div>
      <ul className={`grid auto-rows-fr grid-cols-2 gap-3 lg:gap-4 ${ready ? "" : "invisible"}`}>
        {SUPPORTED_LANGUAGES.map(({ code, nativeName, englishName }) => (
          <li key={code}>
            <button type="button" aria-current={chosen === code || undefined} onClick={() => onChoose(code)} className={`hand-drawn h-full w-full bg-white px-3 py-2 hover:bg-signal aria-[current]:bg-signal ${FOCUS}`}>
              <span lang={htmlLang(code)} className="block font-native text-2xl font-bold leading-normal lg:text-3xl lg:leading-normal">{nativeName}</span>
              <span className="block text-lg leading-tight">{englishName}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
