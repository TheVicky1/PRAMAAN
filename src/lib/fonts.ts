import {
  Anek_Latin,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Oriya,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
  Yatra_One,
} from "next/font/google";

/**
 * Interface typeface. Anek is drawn by Ek Type (Mumbai) as one family across
 * Latin and the Indian scripts, so it sits comfortably beside Noto's regional cuts.
 */
const brand = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anek-latin",
  display: "swap",
});

/** Headline face, modelled on the hand-painted signs of Mumbai's local railway. */
const display = Yatra_One({
  weight: "400",
  subsets: ["latin", "devanagari"],
  variable: "--font-yatra",
  display: "swap",
});

// Native-script faces are not preloaded. Each has its own unicode-range, so the
// browser downloads a file only when that script is actually on screen. The generated
// Arial fallbacks are off: inside the shared stack they would sit ahead of later scripts.
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-noto-devanagari", display: "swap", preload: false, adjustFontFallback: false });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-noto-tamil", display: "swap", preload: false, adjustFontFallback: false });
const telugu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-noto-telugu", display: "swap", preload: false, adjustFontFallback: false });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-noto-kannada", display: "swap", preload: false, adjustFontFallback: false });
const malayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], variable: "--font-noto-malayalam", display: "swap", preload: false, adjustFontFallback: false });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-noto-bengali", display: "swap", preload: false, adjustFontFallback: false });
const gujarati = Noto_Sans_Gujarati({ subsets: ["gujarati"], variable: "--font-noto-gujarati", display: "swap", preload: false, adjustFontFallback: false });
const gurmukhi = Noto_Sans_Gurmukhi({ subsets: ["gurmukhi"], variable: "--font-noto-gurmukhi", display: "swap", preload: false, adjustFontFallback: false });
const odia = Noto_Sans_Oriya({ subsets: ["oriya"], variable: "--font-noto-odia", display: "swap", preload: false, adjustFontFallback: false });

/** Apply to <html>. Then use `font-display` for headlines, `font-brand` for UI and `font-native` for any Indian script. */
export const fontVariables = [
  brand,
  display,
  devanagari,
  tamil,
  telugu,
  kannada,
  malayalam,
  bengali,
  gujarati,
  gurmukhi,
  odia,
]
  .map((font) => font.variable)
  .join(" ");
