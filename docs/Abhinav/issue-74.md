# Issue 74: Talking post

A post picture can become a short video in which Sarvam says the person's name in their own language.

## What was built

| Part | Where |
|---|---|
| Voice API | `src/app/api/post/voice/route.ts`, `src/lib/voice/hello.ts` |
| Video maker | `src/components/post/video.ts` |
| Landing page | `src/components/marketing/SharePost.tsx`, plus a line in the hero and a footer link |

The button is in `src/components/post/TalkingPost.tsx`. See `docs/Mahak/talking-post-button.md`.

## How to use it

```ts
const { audioBase64 } = await (await fetch("/api/post/voice", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name, nameNative, languageCode }),
})).json();
const file = await makeVideo(canvas, audioBase64); // File, or null when the browser can't
```

- `nameNative` is optional, so the shape in the issue still works. Send it when the page has it. Name fixes are stored under the English spelling, so with both names the sound is the same as in "Hear this name". It also saves a conversion.
- Browsers open the share sheet only soon after a tap. Make the video first, then share it with a second tap.
- Hide the button, or keep offering the picture, when the result is `null`.

## How it works

**Voice.** The API speaks one fixed line, "Hello, I am (name)". It uses the same voice and name fixes as "Hear this name". An English name is first written in the person's script. None of the ten lines shows if the speaker is a man or a woman.

**Video.** The browser's own encoders (WebCodecs) make the video, and [Mediabunny](https://mediabunny.dev) puts the file together. We did not use `MediaRecorder`, which records a canvas in real time:

- It has been reported to stop on large canvases on Android ([Chrome bug 897727](https://paul.kinlan.me/chrome-bug-897727mediarecorder-using-canvas-capturestreamfails-for-large-canvas-elements-on-android/)) and to save empty files with sound on iOS ([report](https://stackoverflow.com/questions/76909547/mobile-audio-tracks-not-working-with-mediastream-mediarecorder)).
- It takes as long as the video. This way takes about a second on a laptop.

Known browser problems it works around:

- iOS 26.2 was seen to freeze on some H.264 profiles, on the iPhone simulator ([issue 587](https://github.com/Vanilagy/mediabunny/issues/587)). Baseline is tried first, a way that does nothing for 8 seconds is skipped, and it gives up after 45 seconds.
- An encoder can say yes and still fail. Then the next way is tried: a smaller MP4 (720 x 1280), and a WebM last.
- Older iPhones and Linux can't encode AAC. An encoder is then downloaded, so they still get an MP4.

The video code is about 180 KB and is downloaded only when somebody makes a video. The extra AAC encoder is about 290 KB more, only where it is needed.

## Limits

| What | Limit |
|---|---|
| Name | 120 letters and 7 words, plus up to 5 initials. No digits, web addresses, line breaks or `!` `?` |
| One address | 60 requests a minute |
| New sounds, one address | 200 a day |
| New sounds, everyone together | 1,000 a day |
| Name conversions | 20 a minute, taken from the 30 all posts share, and 2,000 a day. The other 30 of Sarvam's 60 are left for badges |

These are separate from "Hear this name", so posts can't stop it. Past the conversion limit the name is spoken as it was typed.

A short sentence made only of letters can still pass as a name. We can't tell the two apart, so the word limit only keeps it short.

## Edge cases

- Curly quotes, long dashes, invisible marks, brackets, `S/o` and odd spaces in a name are tidied, not refused.
- A long name makes a longer video, so it is never cut.
- A see-through picture gets a white background. Otherwise it would turn black.
- Pictures larger than 1080 x 1920 are made smaller, and odd sizes are rounded to even ones.
- No `VideoEncoder`, no usable format, or a broken sound: `null`.

## Proof

Production build, real Sarvam, desktop Chrome:

- All ten languages were spoken and sent back to Sarvam's speech to text. Every greeting and name came back right, apart from small spelling differences such as వెంకట for వెంకట్.
- 1080 x 1920, 1080 x 1350 and 1080 x 1080 gave H.264 and AAC MP4 files of 6 seconds and about 150 KB, in about 1 second. ffmpeg read them without errors. The file's index comes first, so it can play before it has fully loaded.
- With H.264 switched off it made a WebM. With no encoder, no format or a broken sound it gave `null`.

**Not tested yet:** a real phone, Safari, and WhatsApp itself.

![The new section on the landing page](screenshots/issue-74-landing.jpg)
