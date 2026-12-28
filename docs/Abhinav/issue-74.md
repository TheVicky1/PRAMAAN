# Issue #74: Post captions API

- Issue: [#74](https://github.com/TheVicky1/PRAMAAN/issues/74)
- Assignee: Abhinav Singh (`@OfficialAbhinavSingh`)
- Status: built, unit tested, and run against the real Sarvam API in all 10 languages on 29 Dec 2026.

## 1. What it does

`POST /api/post-captions` writes four captions about one event, each in English and in the person's language.

```
{ eventId, languageCode, topic: "going" | "speaking" | "built" | "won", line?: string (up to 200) }
200 { captions: { linkedin, whatsapp, x, instagram }, source: "sarvam" | "ready" }
```

Each caption is `{ english, native }`. The event's hashtags and handles are already in it. The event link is not, the editor adds it. `source` is `"ready"` only when none of the four came from Sarvam.

| Status | When |
| :--- | :--- |
| 400 | Wrong input |
| 404 | No such event |
| 429 | One visitor asked more than 40 times in 10 minutes (`Retry-After` is set) |
| 503 | The event could not be loaded |

Sarvam being slow, down or over its allowance is never an error. The person gets ready-made captions.

## 2. Files

| File | Purpose |
| :--- | :--- |
| `src/app/api/post-captions/route.ts` | Input, limits, status codes |
| `src/lib/captions/platforms.ts` | Rules for each platform, X's way of counting, hashtags and handles |
| `src/lib/captions/ready.ts` | Ready-made captions in 11 languages |
| `src/lib/captions/write.ts` | Prompts, checks and the second try |
| `src/lib/sarvam/llm.ts` | `chatComplete` can now take a JSON schema and a time limit |
| `src/lib/sarvam/prism.ts` | New `askPrism`, several yes/no questions about one text |
| `tests/post-captions.test.ts` | Tests |

## 3. How it works

1. Sarvam 105B writes the four English posts.
2. It then rewrites them in the person's language. At the same time Prism checks the English for made-up facts.
3. Prism checks the native text against the English.
4. Code checks length, script, links, numbers, prizes, times and places.
5. Captions that fail are asked for once more, if the first try took under 5 seconds. Any that still fail are ready-made ones.

Only the topic and the person's line go to Sarvam. The model writes `{event}` and the name is put in at the end, so it is always spelled right. Card details are never read. The logs name the reason a caption was dropped, not its text.

Why it is not one request or a plain translation:

| Tried with real calls | Result |
| :--- | :--- |
| One request for both languages | The "English" was sometimes in Malayalam, Marathi or Hindi. Hindi and Punjabi mostly showed gender |
| Mayura, `modern-colloquial` | Heavy mixing with English words, and it uses the 60 a minute that making a badge needs |
| English, then a rewrite with examples | Correct language, natural, about 0.7 s for each step |

**Gender.** In Hindi, Marathi, Gujarati and Punjabi a verb can show if the writer is a man or a woman, and we don't know. The prompt shows other ways to say it ("मेरा सेशन है"), and code drops captions that still show it.

**Made-up facts.** Prism gives a probability for "this claims something nobody said". The limit is 0.3.

| Text | Honest | Made up |
| :--- | :--- | :--- |
| English, 16 samples | 0.03 to 0.20 | 0.21 to 0.98 |
| Native, 14 samples in 6 languages | 0.02 to 0.06 | 0.36 to 0.97 |

One made-up English sample ("a key gathering for our tech community", 0.21) is under the limit, so vague praise can still pass.

## 4. Limits used

| Platform | Rule here | Source |
| :--- | :--- | :--- |
| X | 256, which leaves 24 for a space and the link | [Counting characters](https://docs.x.com/fundamentals/counting-characters): 280, a link is 23, an emoji is 2. [twitter-text v3](https://github.com/twitter/twitter-text/blob/master/config/v3.json): code points up to 4351 count once, which covers all ten Indian scripts |
| LinkedIn | First sentence up to 140, 3 hashtags | From the issue. The post limit is [3,000](https://www.linkedin.com/help/linkedin/answer/a528176). LinkedIn does not publish where "see more" starts |
| Instagram | First sentence up to 125, 5 hashtags | From the issue. [Five hashtags](https://www.instagram.com/p/DSalTolEbvf/) is Instagram's own limit since December 2025. The 125 is a rule of thumb |
| WhatsApp | Up to 220 | Our choice for "1 or 2 lines" |

Sarvam: [structured output](https://docs.sarvam.ai/api/token-factory/chat-completions), [rate limits](https://docs.sarvam.ai/api/getting-started/rate-limits) (60 chat requests a minute for the project), [Mayura](https://docs.sarvam.ai/api/api-guides-tutorials/models/mayura).

One press uses two chat requests, or four with a second try. So Sarvam is used for at most 12 presses a minute and 1,500 a day from everyone together. After that people get ready-made captions.

## 5. Real run

One request in each language, topics mixed, half of them with a line, on a production build.

| Language | Topic | Line | Time |
| :--- | :--- | :--- | :--- |
| Hindi | speaking | English | 1.5 s |
| Tamil | built | Tamil | 2.1 s |
| Telugu | going | none | 1.3 s |
| Kannada | won | English | 1.6 s |
| Malayalam | going | English | 1.6 s |
| Bengali | built | none | 5.7 s |
| Marathi | speaking | Marathi | 1.7 s |
| Gujarati | won | none | 1.6 s |
| Punjabi | going | English | 1.4 s |
| Odia | speaking | none | 1.2 s |

39 of the 40 captions came from Sarvam. One Bengali caption was ready-made, because its second try came back as broken JSON. That answer ran on to the token limit, so the limit was lowered from 1,500 to 800 afterwards.

Also checked: the same request twice gives different captions, and with Sarvam unreachable the answer is 200 with `source: "ready"`.

## 6. Known gaps

- No native speaker has read the captions yet. The ready-made ones were translated back to English with Mayura and read there.
- With no line there is little to say, so those captions are short and sometimes alike.
- The limits are kept in memory and start again when the server restarts.
- `lengthOnX` in `src/components/card/captions.ts` counts an emoji as 1 or more by its parts. X counts 2. The editor should use the one in `src/lib/captions/platforms.ts`.
- Proposed for `src/types/pramaan.ts`: `PostCaptionsResponse`, now in `src/lib/captions/write.ts`.
- Not done from "if there is time": speaking the post, the link preview for the event page, and the landing page check.
