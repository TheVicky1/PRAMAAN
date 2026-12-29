import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";
import { me } from "./me";

const KEY = "pramaan-language";
const isOurs = (code: string | null | undefined): code is LanguageCode => SUPPORTED_LANGUAGES.some((one) => one.code === code);

/** The language someone picked, so the badge and the post never both ask. */
export const pickedLanguage = {
  read: (): LanguageCode | null => {
    try {
      const kept = localStorage.getItem(KEY);
      return isOurs(kept) ? kept : null;
    } catch {
      return null;
    }
  },
  write: (code: LanguageCode | null) => {
    try {
      if (code) localStorage.setItem(KEY, code);
      else localStorage.removeItem(KEY);
    } catch {
      // Then they are asked again next time.
    }
  },
};

/** What this phone already says about the language: their choice, their badge, or the phone's own. Null means ask. */
export function knownLanguage(): LanguageCode | null {
  const own = navigator.languages.map((tag) => tag.slice(0, 2)).map((tag) => (tag === "or" ? "od-IN" : `${tag}-IN`));
  return pickedLanguage.read() ?? me.read()?.languageCode ?? own.find(isOurs) ?? null;
}
