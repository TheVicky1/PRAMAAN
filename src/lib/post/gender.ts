// In Hindi, Marathi, Gujarati and Punjabi, a verb after "I" shows if the
// speaker is a man or a woman. Nobody tells us that, so a post must not guess.

/** Each script holds its own patterns, so one list works for all of them. */
const MAN = [
  /(रहा|ता|गया|आया|वाला)\s+(हूँ|हूं)|[ूऊ][ँं]गा|(?<![\p{L}\p{M}])मैं\s[^।.!?\n]*(रहा|ता|गया|आया)\s+था/u,
  /(?<![\p{L}\p{M}])मी\s[^।.!?\n]*(तोय|तो|लो)(?=[\s,।.!?]|$)/u,
  /(રહ્યો|વાનો|યો|ેલો)\s+છું/u,
  /(ਰਿਹਾ|ਦਾ|ਗਿਆ)\s+ਹਾਂ|ਾਂਗਾ/u,
  /(raha|ta|gaya|aaya|wala)\s+(hoon|hun|hu)\b|\w(unga|oonga)\b|\bmain\s[^.!?\n]*(raha|\wta|gaya|aaya)\s+tha\b/i,
];
const WOMAN = [
  /(रही|ती|गई|गयी|आई|आयी|वाली)\s+(हूँ|हूं)|[ूऊ][ँं]गी|(?<![\p{L}\p{M}])मैं\s[^।.!?\n]*(रही|ती|गई|गयी|आई|आयी)\s+थी/u,
  /(?<![\p{L}\p{M}])मी\s[^।.!?\n]*(तेय|ते|ले)(?=[\s,।.!?]|$)/u,
  /(રહી|વાની|ેલી)\s+છું/u,
  /(ਰਹੀ|ਦੀ|ਗਈ)\s+ਹਾਂ|ਾਂਗੀ/u,
  /(rahi|ti|gayi|gai|aayi|wali)\s+(hoon|hun|hu)\b|\w(ungi|oongi)\b|\bmain\s[^.!?\n]*(rahi|\wti|gayi|gai|aayi)\s+thi\b/i,
];

const shows = (text: string, patterns: RegExp[]) => patterns.some((pattern) => pattern.test(text));

/** True when the line makes the writer a man or a woman and their own words did not. */
export function showsUntoldGender(line: string, said: string[]): boolean {
  const [saidMan, saidWoman] = [MAN, WOMAN].map((patterns) => said.some((answer) => shows(answer, patterns)));
  return (shows(line, MAN) && !(saidMan && !saidWoman)) || (shows(line, WOMAN) && !(saidWoman && !saidMan));
}
