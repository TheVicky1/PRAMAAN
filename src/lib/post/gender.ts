// In Hindi, Marathi, Gujarati and Punjabi, a verb after "I" shows if the
// speaker is a man or a woman. Nobody tells us that, so a post must not guess.

/**
 * "I", and the words up to its verb. It stops at a comma or a joining word,
 * because the verb after one belongs to someone else: "I was there, the demo stopped".
 */
const HINDI_I = String.raw`(?<![\p{L}\p{M}])मैं(?:\s+(?!(?:और|पर|लेकिन|मगर|तो|जब|तब|कि|क्योंकि|जो)\s)[^\s,।.!?]+)*?\s+[^\s,।.!?]*`;
const MARATHI_I = String.raw`(?<![\p{L}\p{M}])मी(?:\s+(?!(?:आणि|व|पण|तर|जेव्हा|तेव्हा|की|कारण|जो|जे)\s)[^\s,।.!?]+)*?\s+`;
const HINGLISH_I = String.raw`\bmain(?:\s+(?!(?:aur|par|lekin|magar|toh?|jab|tab|ki|kyunki|jo)\s)[^\s,.!?]+)*?\s+[^\s,.!?]*`;
const END = String.raw`(?![\p{L}\p{M}])`;

/** Each script holds its own patterns, so one list works for all of them. */
const MAN = [
  /(रहा|ता|गया|आया|वाला)\s+(हूँ|हूं)|[ूऊ][ँं]गा/u,
  new RegExp(`${HINDI_I}(रहा|ता|गया|आया)\\s+था${END}`, "u"),
  // Only verbs we know. Many other Marathi words end the same way.
  new RegExp(`${MARATHI_I}(गेलो|झालो|होतो|आलो|राहिलो|घाबरलो|शिकलो|बोललो|पडलो|थकलो|करतो|शिकतो|जातो|[\\p{L}\\p{M}]+तोय)${END}`, "u"),
  /(રહ્યો|વાનો|યો|ેલો)\s+છું/u,
  /(ਰਿਹਾ|ਦਾ|ਗਿਆ)\s+ਹਾਂ|ਾਂਗਾ/u,
  /(raha|ta|gaya|aaya|wala)\s+(hoon|hun|hu)\b|\w(unga|oonga)\b/i,
  new RegExp(`${HINGLISH_I}(raha|\\wta|gaya|aaya)\\s+tha\\b`, "i"),
];
const WOMAN = [
  /(रही|ती|गई|गयी|आई|आयी|वाली)\s+(हूँ|हूं)|[ूऊ][ँं]गी/u,
  new RegExp(`${HINDI_I}(रही|ती|गई|गयी|आई|आयी)\\s+थी${END}`, "u"),
  new RegExp(`${MARATHI_I}(गेले|झाले|होते|आले|राहिले|घाबरले|शिकले|बोलले|पडले|थकले|करते|शिकते|जाते|[\\p{L}\\p{M}]+तेय)${END}`, "u"),
  /(રહી|વાની|ેલી)\s+છું/u,
  /(ਰਹੀ|ਦੀ|ਗਈ)\s+ਹਾਂ|ਾਂਗੀ/u,
  /(rahi|ti|gayi|gai|aayi|wali)\s+(hoon|hun|hu)\b|\w(ungi|oongi)\b/i,
  new RegExp(`${HINGLISH_I}(rahi|\\wti|gayi|gai|aayi)\\s+thi\\b`, "i"),
];

const shows = (text: string, patterns: RegExp[]) => patterns.some((pattern) => pattern.test(text));

/** True when the line makes the writer a man or a woman and their own words did not. */
export function showsUntoldGender(line: string, said: string[]): boolean {
  const [saidMan, saidWoman] = [MAN, WOMAN].map((patterns) => said.some((answer) => shows(answer, patterns)));
  return (shows(line, MAN) && !(saidMan && !saidWoman)) || (shows(line, WOMAN) && !(saidWoman && !saidMan));
}
