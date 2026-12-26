// Anek is one type family drawn for Latin and nine Indian scripts, so a name
// keeps the same weight and rhythm in every language. Only the Latin face is
// preloaded; each script's file is fetched the first time it is shown.

import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Latin,
  Anek_Malayalam,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
} from "next/font/google";
import type { ScriptKey } from "./content";

export const anekLatin = Anek_Latin({ subsets: ["latin"], display: "swap", variable: "--font-anek" });

const devanagari = Anek_Devanagari({ subsets: ["devanagari"], display: "swap", preload: false });
const tamil = Anek_Tamil({ subsets: ["tamil"], display: "swap", preload: false });
const telugu = Anek_Telugu({ subsets: ["telugu"], display: "swap", preload: false });
const kannada = Anek_Kannada({ subsets: ["kannada"], display: "swap", preload: false });
const malayalam = Anek_Malayalam({ subsets: ["malayalam"], display: "swap", preload: false });
const bangla = Anek_Bangla({ subsets: ["bengali"], display: "swap", preload: false });
const gujarati = Anek_Gujarati({ subsets: ["gujarati"], display: "swap", preload: false });
const gurmukhi = Anek_Gurmukhi({ subsets: ["gurmukhi"], display: "swap", preload: false });
const odia = Anek_Odia({ subsets: ["oriya"], display: "swap", preload: false });

// CSS font-family values, usable in style props and in canvas font strings.
export const LATIN_FAMILY = anekLatin.style.fontFamily;

export const SCRIPT_FAMILY: Record<ScriptKey, string> = {
  hi: devanagari.style.fontFamily,
  mr: devanagari.style.fontFamily,
  ta: tamil.style.fontFamily,
  te: telugu.style.fontFamily,
  kn: kannada.style.fontFamily,
  ml: malayalam.style.fontFamily,
  bn: bangla.style.fontFamily,
  gu: gujarati.style.fontFamily,
  pa: gurmukhi.style.fontFamily,
  od: odia.style.fontFamily,
};
