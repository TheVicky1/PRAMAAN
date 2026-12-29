import type { PublicEvent } from "@/lib/events/public-event";
import type { LanguageCode } from "@/types/pramaan";

export interface Captions {
  english: string;
  native: string;
}

/** For badges made from a letter, or when the phone has forgotten Sarvam's caption. */
const READY: Record<LanguageCode, (event: string) => string> = {
  "hi-IN": (event) => `${event} का मेरा बैज आ गया!`,
  "ta-IN": (event) => `${event} நிகழ்வுக்கான எனது பேட்ஜ் வந்துவிட்டது!`,
  "te-IN": (event) => `${event} కోసం నా బ్యాడ్జ్ వచ్చేసింది!`,
  "kn-IN": (event) => `${event} ಕಾರ್ಯಕ್ರಮದ ನನ್ನ ಬ್ಯಾಡ್ಜ್ ಬಂದಿದೆ!`,
  "ml-IN": (event) => `${event} പരിപാടിയുടെ എന്റെ ബാഡ്ജ് കിട്ടി!`,
  "bn-IN": (event) => `${event}-এর জন্য আমার ব্যাজ এসে গেছে!`,
  "mr-IN": (event) => `${event} साठी माझा बॅज आला!`,
  "gu-IN": (event) => `${event} માટે મારો બેજ આવી ગયો!`,
  "pa-IN": (event) => `${event} ਲਈ ਮੇਰਾ ਬੈਜ ਆ ਗਿਆ!`,
  "od-IN": (event) => `${event} ପାଇଁ ମୋ ବ୍ୟାଜ୍ ଆସିଗଲା!`,
};

export function readyCaptions(event: Pick<PublicEvent, "name" | "hashtag" | "socialHandles">, language: LanguageCode): Captions {
  const tagged = (text: string) => [text, event.hashtag?.trim(), event.socialHandles?.trim()].filter(Boolean).join(" ");
  return { english: tagged(`My badge for ${event.name} is here!`), native: tagged(READY[language](event.name)) };
}

/** X counts any link as 23 characters, plus the space before it. */
export const X_LIMIT = 280 - 24;
export const lengthOnX = (caption: string) => [...caption.trim()].length;

/** `link` is the event page. A card's own page must never be posted. */
export const shareLinks = (caption: string, link: string) => ({
  whatsapp: `https://wa.me/?text=${encodeURIComponent(`${caption.trim()}\n${link}`)}`,
  x: `https://x.com/intent/post?text=${encodeURIComponent(caption.trim())}&url=${encodeURIComponent(link)}`,
  // LinkedIn's feed composer prefills the post text box directly via shareActive=true&text=...
  linkedin: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${caption.trim()}\n\n${link}`)}`,
});
