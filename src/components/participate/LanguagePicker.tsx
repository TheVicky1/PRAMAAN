import { FOCUS } from "@/components/organiser/ui";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";

/** The same on the badge and the post, and either one remembers it for the other. */
export function LanguagePicker({ language, disabled = false, onLanguage }: { language: LanguageCode; disabled?: boolean; onLanguage: (code: LanguageCode) => void }) {
  return (
    <p className="text-xl">
      <label htmlFor="spoken-language">I’ll speak in </label>
      <select id="spoken-language" value={language} disabled={disabled} onChange={(change) => onLanguage(change.target.value as LanguageCode)} className={`cursor-pointer rounded-lg border-2 border-ink bg-white px-3 py-2 font-native text-lg font-semibold ${FOCUS}`}>
        {SUPPORTED_LANGUAGES.map(({ code, nativeName, englishName }) => <option key={code} value={code}>{nativeName} ({englishName})</option>)}
      </select>
    </p>
  );
}
