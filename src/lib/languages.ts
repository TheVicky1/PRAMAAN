import type { LanguageCode } from "@/types/pramaan";

/** HTML wants the ISO tag for Odia; "od" is only Sarvam's code. */
export const htmlLang = (code: LanguageCode) => (code === "od-IN" ? "or" : code.slice(0, 2));
