import type { LanguageCode } from "@/types/pramaan";
import { PLATFORMS, X_LIMIT, lengthOnX, type Caption, type Platform, type PostCaptions, type Topic } from "./platforms";

type Two = readonly [string, string];
interface Words extends Record<Topic, string> {
  linkedin: Two;
  whatsapp: Two;
  x: Two;
  instagram: Two;
}

/**
 * Captions that need no Sarvam call. "{e}" is the event. None of them shows
 * whether the writer is a man or a woman, says when the event is, or adds a fact.
 */
const WORDS: Record<LanguageCode | "en", Words> = {
  en: {
    going: "I'm going to {e}!",
    speaking: "I'm speaking at {e}!",
    built: "I built something new at {e}!",
    won: "I won at {e}!",
    linkedin: ["If you work in this field too, let's connect.", "I would love to hear what you think about this."],
    whatsapp: ["Good news!", "I wanted you to know first!"],
    x: ["Let's talk!", "Tell me what you think!"],
    instagram: ["More about this soon!", "This makes me so happy!"],
  },
  "hi-IN": {
    going: "{e} में मिलते हैं!",
    speaking: "{e} में मेरा सेशन है!",
    built: "{e} में मैंने कुछ नया बनाया है!",
    won: "{e} में मेरी जीत हुई है!",
    linkedin: ["अगर आप भी इसी क्षेत्र में हैं, तो ज़रूर जुड़ें।", "इस बारे में आपके विचार जानकर अच्छा लगेगा।"],
    whatsapp: ["एक अच्छी खबर!", "सबसे पहले आपको बताना था!"],
    x: ["आइए, बात करते हैं!", "अपनी राय ज़रूर बताएँ!"],
    instagram: ["इस बारे में और बातें जल्द!", "बहुत खुशी हो रही है!"],
  },
  "ta-IN": {
    going: "{e} நிகழ்வில் சந்திப்போம்!",
    speaking: "{e} நிகழ்வில் நான் பேசுகிறேன்!",
    built: "{e} நிகழ்வில் புதிதாக ஒன்றை உருவாக்கினேன்!",
    won: "{e} நிகழ்வில் வெற்றி பெற்றேன்!",
    linkedin: ["நீங்களும் இந்தத் துறையில் இருந்தால், தொடர்பு கொள்ளுங்கள்.", "இதைப் பற்றி உங்கள் கருத்துகளை அறிய விரும்புகிறேன்."],
    whatsapp: ["ஒரு நல்ல செய்தி!", "உங்களிடம்தான் முதலில் சொல்ல நினைத்தேன்!"],
    x: ["வாருங்கள், பேசலாம்!", "உங்கள் கருத்தைச் சொல்லுங்கள்!"],
    instagram: ["இதைப் பற்றி மேலும் விரைவில்!", "மிகவும் மகிழ்ச்சியாக இருக்கிறது!"],
  },
  "te-IN": {
    going: "{e} లో కలుద్దాం!",
    speaking: "{e} లో నేను మాట్లాడుతున్నాను!",
    built: "{e} లో నేను కొత్తది ఒకటి తయారు చేశాను!",
    won: "{e} లో నేను గెలిచాను!",
    linkedin: ["మీరూ ఇదే రంగంలో ఉంటే, తప్పకుండా సంప్రదించండి.", "దీని గురించి మీ అభిప్రాయాలు తెలుసుకోవాలని ఉంది."],
    whatsapp: ["ఒక మంచి వార్త!", "ముందుగా మీకే చెప్పాలనుకున్నాను!"],
    x: ["రండి, మాట్లాడుకుందాం!", "మీ అభిప్రాయం చెప్పండి!"],
    instagram: ["దీని గురించి మరిన్ని విశేషాలు త్వరలో!", "చాలా సంతోషంగా ఉంది!"],
  },
  "kn-IN": {
    going: "{e} ಕಾರ್ಯಕ್ರಮದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ!",
    speaking: "{e} ಕಾರ್ಯಕ್ರಮದಲ್ಲಿ ನಾನು ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ!",
    built: "{e} ಕಾರ್ಯಕ್ರಮದಲ್ಲಿ ನಾನು ಹೊಸದೊಂದನ್ನು ರೂಪಿಸಿದ್ದೇನೆ!",
    won: "{e} ಕಾರ್ಯಕ್ರಮದಲ್ಲಿ ನಾನು ಗೆದ್ದಿದ್ದೇನೆ!",
    linkedin: ["ನೀವೂ ಇದೇ ಕ್ಷೇತ್ರದಲ್ಲಿದ್ದರೆ, ಖಂಡಿತ ಸಂಪರ್ಕಿಸಿ.", "ಇದರ ಬಗ್ಗೆ ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ತಿಳಿಯಲು ಇಷ್ಟಪಡುತ್ತೇನೆ."],
    whatsapp: ["ಒಂದು ಒಳ್ಳೆಯ ಸುದ್ದಿ!", "ಮೊದಲು ನಿಮಗೇ ಹೇಳಬೇಕೆಂದುಕೊಂಡೆ!"],
    x: ["ಬನ್ನಿ, ಮಾತನಾಡೋಣ!", "ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ!"],
    instagram: ["ಇದರ ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ಶೀಘ್ರದಲ್ಲೇ!", "ತುಂಬಾ ಖುಷಿಯಾಗುತ್ತಿದೆ!"],
  },
  "ml-IN": {
    going: "{e} പരിപാടിയിൽ കാണാം!",
    speaking: "{e} പരിപാടിയിൽ ഞാൻ സംസാരിക്കുന്നുണ്ട്!",
    built: "{e} പരിപാടിയിൽ ഞാൻ പുതിയതൊന്ന് നിർമ്മിച്ചു!",
    won: "{e} പരിപാടിയിൽ ഞാൻ വിജയിച്ചു!",
    linkedin: ["നിങ്ങളും ഇതേ മേഖലയിലാണെങ്കിൽ, തീർച്ചയായും ബന്ധപ്പെടൂ.", "ഇതിനെക്കുറിച്ച് നിങ്ങളുടെ അഭിപ്രായം അറിയാൻ ആഗ്രഹമുണ്ട്."],
    whatsapp: ["ഒരു സന്തോഷവാർത്ത!", "ആദ്യം നിങ്ങളോട് പറയണമെന്ന് തോന്നി!"],
    x: ["വരൂ, സംസാരിക്കാം!", "നിങ്ങളുടെ അഭിപ്രായം പറയൂ!"],
    instagram: ["ഇതിനെക്കുറിച്ച് കൂടുതൽ ഉടൻ!", "വളരെ സന്തോഷം തോന്നുന്നു!"],
  },
  "bn-IN": {
    going: "{e}-এ দেখা হবে!",
    speaking: "{e}-এ আমার সেশন আছে!",
    built: "{e}-এ আমি নতুন কিছু বানিয়েছি!",
    won: "{e}-এ আমি জিতেছি!",
    linkedin: ["আপনিও যদি এই ক্ষেত্রে কাজ করেন, তাহলে যোগাযোগ করুন।", "এ বিষয়ে আপনার ভাবনা জানতে পারলে ভালো লাগবে।"],
    whatsapp: ["একটা ভালো খবর!", "সবার আগে আপনাকে জানাতে চেয়েছিলাম!"],
    x: ["আসুন, কথা বলি!", "আপনার মতামত জানাবেন!"],
    instagram: ["এ নিয়ে আরও জানাব শিগগিরই!", "খুব আনন্দ হচ্ছে!"],
  },
  "mr-IN": {
    going: "{e} मध्ये भेटूया!",
    speaking: "{e} मध्ये माझं सत्र आहे!",
    built: "{e} मध्ये मी काहीतरी नवीन बनवलं आहे!",
    won: "{e} मध्ये माझा विजय झाला आहे!",
    linkedin: ["तुम्हीही याच क्षेत्रात असाल, तर नक्की संपर्क साधा.", "याबद्दल तुमचे विचार ऐकायला आवडतील."],
    whatsapp: ["एक आनंदाची बातमी!", "सर्वात आधी तुम्हाला सांगायचं होतं!"],
    x: ["चला, बोलूया!", "तुमचं मत नक्की सांगा!"],
    instagram: ["याबद्दल आणखी लवकरच!", "खूप आनंद होतोय!"],
  },
  "gu-IN": {
    going: "{e} માં મળીએ!",
    speaking: "{e} માં મારું સત્ર છે!",
    built: "{e} માં મેં કંઈક નવું બનાવ્યું છે!",
    won: "{e} માં મારી જીત થઈ છે!",
    linkedin: ["તમે પણ આ જ ક્ષેત્રમાં હો, તો જરૂર સંપર્ક કરજો.", "આ વિશે તમારા વિચારો જાણવા ગમશે."],
    whatsapp: ["એક સારા સમાચાર!", "સૌથી પહેલાં તમને જણાવવું હતું!"],
    x: ["ચાલો, વાત કરીએ!", "તમારો અભિપ્રાય જરૂર જણાવજો!"],
    instagram: ["આ વિશે વધુ ટૂંક સમયમાં!", "ખૂબ આનંદ થાય છે!"],
  },
  "pa-IN": {
    going: "{e} ਵਿੱਚ ਮਿਲਦੇ ਹਾਂ!",
    speaking: "{e} ਵਿੱਚ ਮੇਰਾ ਸੈਸ਼ਨ ਹੈ!",
    built: "{e} ਵਿੱਚ ਮੈਂ ਕੁਝ ਨਵਾਂ ਬਣਾਇਆ ਹੈ!",
    won: "{e} ਵਿੱਚ ਮੇਰੀ ਜਿੱਤ ਹੋਈ ਹੈ!",
    linkedin: ["ਜੇ ਤੁਸੀਂ ਵੀ ਇਸੇ ਖੇਤਰ ਵਿੱਚ ਹੋ, ਤਾਂ ਜ਼ਰੂਰ ਸੰਪਰਕ ਕਰੋ।", "ਇਸ ਬਾਰੇ ਤੁਹਾਡੇ ਵਿਚਾਰ ਜਾਣ ਕੇ ਚੰਗਾ ਲੱਗੇਗਾ।"],
    whatsapp: ["ਇੱਕ ਚੰਗੀ ਖ਼ਬਰ!", "ਸਭ ਤੋਂ ਪਹਿਲਾਂ ਤੁਹਾਨੂੰ ਦੱਸਣਾ ਸੀ!"],
    x: ["ਆਓ, ਗੱਲ ਕਰੀਏ!", "ਆਪਣੀ ਰਾਏ ਜ਼ਰੂਰ ਦੱਸੋ!"],
    instagram: ["ਇਸ ਬਾਰੇ ਹੋਰ ਗੱਲਾਂ ਜਲਦੀ!", "ਬਹੁਤ ਖ਼ੁਸ਼ੀ ਹੋ ਰਹੀ ਹੈ!"],
  },
  "od-IN": {
    going: "{e} ରେ ଦେଖା ହେବ!",
    speaking: "{e} ରେ ମୋର ସେସନ୍ ଅଛି!",
    built: "{e} ରେ ମୁଁ କିଛି ନୂଆ ତିଆରି କରିଛି!",
    won: "{e} ରେ ମୁଁ ଜିତିଛି!",
    linkedin: ["ଆପଣ ମଧ୍ୟ ଏହି କ୍ଷେତ୍ରରେ ଥିଲେ, ନିଶ୍ଚୟ ଯୋଗାଯୋଗ କରନ୍ତୁ।", "ଏ ବିଷୟରେ ଆପଣଙ୍କ ମତ ଜାଣିବାକୁ ଭଲ ଲାଗିବ।"],
    whatsapp: ["ଗୋଟିଏ ଭଲ ଖବର!", "ସବୁଠାରୁ ଆଗ ଆପଣଙ୍କୁ ଜଣାଇବାକୁ ଚାହୁଁଥିଲି!"],
    x: ["ଆସନ୍ତୁ, କଥା ହେବା!", "ଆପଣଙ୍କ ମତ ଜଣାନ୍ତୁ!"],
    instagram: ["ଏ ବିଷୟରେ ଆହୁରି କଥା ଖୁବ୍ ଶୀଘ୍ର!", "ବହୁତ ଖୁସି ଲାଗୁଛି!"],
  },
};

const SCRIPTS: Record<LanguageCode | "en", RegExp> = {
  en: /\p{Script=Latin}/gu,
  "hi-IN": /\p{Script=Devanagari}/gu,
  "ta-IN": /\p{Script=Tamil}/gu,
  "te-IN": /\p{Script=Telugu}/gu,
  "kn-IN": /\p{Script=Kannada}/gu,
  "ml-IN": /\p{Script=Malayalam}/gu,
  "bn-IN": /\p{Script=Bengali}/gu,
  "mr-IN": /\p{Script=Devanagari}/gu,
  "gu-IN": /\p{Script=Gujarati}/gu,
  "pa-IN": /\p{Script=Gurmukhi}/gu,
  "od-IN": /\p{Script=Oriya}/gu,
};

/** True when at least half of the letters are in this language's script. */
export function isWrittenIn(text: string, language: LanguageCode | "en"): boolean {
  const all = text.match(/\p{L}/gu)?.length ?? 0;
  const own = text.match(SCRIPTS[language])?.filter((letter) => /\p{L}/u.test(letter)).length ?? 0;
  return all > 0 && own * 2 >= all;
}

interface Post {
  eventName: string;
  languageCode: LanguageCode;
  topic: Topic;
  line?: string;
}

function readyCaption(platform: Platform, language: LanguageCode | "en", post: Post, variant: 0 | 1): string {
  const words = WORDS[language];
  // A function, so a "$" in the event name is not read as a pattern.
  const topic = words[post.topic].replace("{e}", () => post.eventName);
  const extra = words[platform][variant];
  const line = post.line && isWrittenIn(post.line, language) ? post.line.replace(/([^.!?।])$/, language === "en" ? "$1." : "$1") : "";
  if (platform === "whatsapp") return [extra, topic].join(" ");
  const full = [topic, line, extra].filter(Boolean).join(platform === "linkedin" ? "\n\n" : " ");
  return platform === "x" && lengthOnX(full) > X_LIMIT ? `${topic} ${extra}` : full;
}

export function readyPosts(post: Post, variant: 0 | 1): PostCaptions {
  const both = (platform: Platform): Caption => ({
    english: readyCaption(platform, "en", post, variant),
    native: readyCaption(platform, post.languageCode, post, variant),
  });
  return Object.fromEntries(PLATFORMS.map((platform) => [platform, both(platform)])) as PostCaptions;
}
