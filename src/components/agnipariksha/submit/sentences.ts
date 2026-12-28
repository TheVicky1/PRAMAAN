import type { ItemSlot } from "@/lib/agnipariksha/items";
import type { LanguageCode } from "@/types/pramaan";

type Labels = Record<ItemSlot, string>;

/**
 * "My home town: Madurai", never "I am from Madurai". Many languages add an
 * ending to a name inside a sentence, and Hear would then mark a right answer wrong.
 */
const LABELS: Record<LanguageCode, Labels> = {
  "hi-IN": {
    full_name: "मेरा पूरा नाम", first_name: "मेरा पहला नाम", surname: "मेरा उपनाम",
    mother: "मेरी माँ का नाम", father: "मेरे पिता का नाम",
    hometown: "मेरा गाँव या शहर", district: "मेरा ज़िला", college: "मेरा कॉलेज", school: "मेरा स्कूल",
    area: "मेरा इलाका", street: "मेरी गली", city: "मेरा शहर",
  },
  "ta-IN": {
    full_name: "என் முழுப் பெயர்", first_name: "என் முதல் பெயர்", surname: "என் குடும்பப் பெயர்",
    mother: "என் அம்மாவின் பெயர்", father: "என் அப்பாவின் பெயர்",
    hometown: "என் சொந்த ஊர்", district: "என் மாவட்டம்", college: "என் கல்லூரி", school: "என் பள்ளி",
    area: "என் பகுதி", street: "என் தெரு", city: "என் நகரம்",
  },
  "te-IN": {
    full_name: "నా పూర్తి పేరు", first_name: "నా మొదటి పేరు", surname: "నా ఇంటి పేరు",
    mother: "మా అమ్మ పేరు", father: "మా నాన్న పేరు",
    hometown: "మా సొంత ఊరు", district: "మా జిల్లా", college: "నా కాలేజీ", school: "నా స్కూల్",
    area: "మా ప్రాంతం", street: "మా వీధి", city: "మా నగరం",
  },
  "kn-IN": {
    full_name: "ನನ್ನ ಪೂರ್ಣ ಹೆಸರು", first_name: "ನನ್ನ ಮೊದಲ ಹೆಸರು", surname: "ನನ್ನ ಉಪನಾಮ",
    mother: "ನನ್ನ ತಾಯಿಯ ಹೆಸರು", father: "ನನ್ನ ತಂದೆಯ ಹೆಸರು",
    hometown: "ನನ್ನ ಊರು", district: "ನನ್ನ ಜಿಲ್ಲೆ", college: "ನನ್ನ ಕಾಲೇಜು", school: "ನನ್ನ ಶಾಲೆ",
    area: "ನನ್ನ ಪ್ರದೇಶ", street: "ನನ್ನ ಬೀದಿ", city: "ನನ್ನ ನಗರ",
  },
  "ml-IN": {
    full_name: "എന്റെ മുഴുവൻ പേര്", first_name: "എന്റെ ആദ്യ പേര്", surname: "എന്റെ കുടുംബപ്പേര്",
    mother: "എന്റെ അമ്മയുടെ പേര്", father: "എന്റെ അച്ഛന്റെ പേര്",
    hometown: "എന്റെ നാട്", district: "എന്റെ ജില്ല", college: "എന്റെ കോളേജ്", school: "എന്റെ സ്കൂൾ",
    area: "എന്റെ പ്രദേശം", street: "എന്റെ തെരുവ്", city: "എന്റെ നഗരം",
  },
  "bn-IN": {
    full_name: "আমার পুরো নাম", first_name: "আমার প্রথম নাম", surname: "আমার পদবি",
    mother: "আমার মায়ের নাম", father: "আমার বাবার নাম",
    hometown: "আমার দেশের বাড়ি", district: "আমার জেলা", college: "আমার কলেজ", school: "আমার স্কুল",
    area: "আমার এলাকা", street: "আমার রাস্তা", city: "আমার শহর",
  },
  "mr-IN": {
    full_name: "माझे पूर्ण नाव", first_name: "माझे पहिले नाव", surname: "माझे आडनाव",
    mother: "माझ्या आईचे नाव", father: "माझ्या वडिलांचे नाव",
    hometown: "माझे गाव", district: "माझा जिल्हा", college: "माझे कॉलेज", school: "माझी शाळा",
    area: "माझा परिसर", street: "माझा रस्ता", city: "माझे शहर",
  },
  "gu-IN": {
    full_name: "મારું પૂરું નામ", first_name: "મારું પહેલું નામ", surname: "મારી અટક",
    mother: "મારી માતાનું નામ", father: "મારા પિતાનું નામ",
    hometown: "મારું વતન", district: "મારો જિલ્લો", college: "મારી કૉલેજ", school: "મારી શાળા",
    area: "મારો વિસ્તાર", street: "મારી શેરી", city: "મારું શહેર",
  },
  "pa-IN": {
    full_name: "ਮੇਰਾ ਪੂਰਾ ਨਾਮ", first_name: "ਮੇਰਾ ਪਹਿਲਾ ਨਾਮ", surname: "ਮੇਰਾ ਉਪਨਾਮ",
    mother: "ਮੇਰੀ ਮਾਤਾ ਦਾ ਨਾਮ", father: "ਮੇਰੇ ਪਿਤਾ ਦਾ ਨਾਮ",
    hometown: "ਮੇਰਾ ਪਿੰਡ ਜਾਂ ਸ਼ਹਿਰ", district: "ਮੇਰਾ ਜ਼ਿਲ੍ਹਾ", college: "ਮੇਰਾ ਕਾਲਜ", school: "ਮੇਰਾ ਸਕੂਲ",
    area: "ਮੇਰਾ ਇਲਾਕਾ", street: "ਮੇਰੀ ਗਲੀ", city: "ਮੇਰਾ ਸ਼ਹਿਰ",
  },
  "od-IN": {
    full_name: "ମୋର ପୂରା ନାମ", first_name: "ମୋର ପ୍ରଥମ ନାମ", surname: "ମୋର ସାଙ୍ଗିଆ",
    mother: "ମୋ ମାଆଙ୍କ ନାମ", father: "ମୋ ବାପାଙ୍କ ନାମ",
    hometown: "ମୋର ଗାଁ ବା ସହର", district: "ମୋର ଜିଲ୍ଲା", college: "ମୋର କଲେଜ", school: "ମୋର ସ୍କୁଲ",
    area: "ମୋର ଅଞ୍ଚଳ", street: "ମୋର ରାସ୍ତା", city: "ମୋର ସହର",
  },
};

export const itemLabel = (slot: ItemSlot, language: LanguageCode) => LABELS[language][slot];

/** What the person reads aloud. */
export const sentenceFor = (slot: ItemSlot, name: string, language: LanguageCode) =>
  `${itemLabel(slot, language)}: ${name.trim()}`;

const ACTIONS_EN = { start: "Start", sayThis: "Say this", next: "Next", send: "Send" } as const;
export type Action = keyof typeof ACTIONS_EN;

const ACTIONS: Record<LanguageCode, Record<Action, string>> = {
  "hi-IN": { start: "शुरू करें", sayThis: "यह बोलिए", next: "आगे", send: "भेजें" },
  "ta-IN": { start: "தொடங்கு", sayThis: "இதைச் சொல்லுங்கள்", next: "அடுத்து", send: "அனுப்பு" },
  "te-IN": { start: "ప్రారంభించండి", sayThis: "ఇది చెప్పండి", next: "తర్వాత", send: "పంపండి" },
  "kn-IN": { start: "ಪ್ರಾರಂಭಿಸಿ", sayThis: "ಇದನ್ನು ಹೇಳಿ", next: "ಮುಂದೆ", send: "ಕಳುಹಿಸಿ" },
  "ml-IN": { start: "തുടങ്ങുക", sayThis: "ഇത് പറയുക", next: "അടുത്തത്", send: "അയയ്ക്കുക" },
  "bn-IN": { start: "শুরু করুন", sayThis: "এটি বলুন", next: "এগিয়ে যান", send: "পাঠান" },
  "mr-IN": { start: "सुरू करा", sayThis: "हे बोला", next: "पुढे", send: "पाठवा" },
  "gu-IN": { start: "શરૂ કરો", sayThis: "આ બોલો", next: "આગળ", send: "મોકલો" },
  "pa-IN": { start: "ਸ਼ੁਰੂ ਕਰੋ", sayThis: "ਇਹ ਬੋਲੋ", next: "ਅੱਗੇ", send: "ਭੇਜੋ" },
  "od-IN": { start: "ଆରମ୍ଭ କରନ୍ତୁ", sayThis: "ଏହା କୁହନ୍ତୁ", next: "ଆଗକୁ", send: "ପଠାନ୍ତୁ" },
};

export const action = (id: Action, language: LanguageCode) => ({ native: ACTIONS[language][id], english: ACTIONS_EN[id] });
