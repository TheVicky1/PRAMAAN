import { htmlLang } from "@/lib/languages";
import type { LanguageCode } from "@/types/pramaan";
import { action, type Action } from "./sentences";

export function ActionLabel({ id, language }: { id: Action; language: LanguageCode }) {
  const { native, english } = action(id, language);
  return (
    <>
      <span lang={htmlLang(language)} className="block font-native leading-normal">{native}</span>
      <span className="block text-base font-medium leading-tight">{english}</span>
    </>
  );
}
