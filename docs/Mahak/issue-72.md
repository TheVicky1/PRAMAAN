# Issue 72: Post studio

Talk for 20 seconds and get a finished post, in your own language. It lives at `/post` and is open to anyone.

## What was solved

People who do something good at an event often don't post about it, because they don't know what to write. Before this, everyone got one picture and one caption for every platform.

1. **Talk** about what happened. Typing also works.
2. **One question.** Sarvam listens, then asks one question back, out loud. The person can also fix what was heard, their name and the event.
3. **Four finished posts:** The story, Proud, Funny and Thank you. Each has a picture and a separate caption for LinkedIn, WhatsApp, X and Instagram. They can be in English or the person's language, and Hindi speakers also get Hinglish.
4. **Change it by talking:** "make it shorter", "make it blue". "Edit it myself" opens the full editor.
5. **Post it:** share from the phone, or save the picture and open the platform with the caption copied.

## How it works

| File | What it does |
|---|---|
| `src/app/post/page.tsx` | The page. `?event=` comes from an event page and `?badge=` from an approved badge |
| `src/lib/post/writer.ts` | Everything we ask Sarvam: the question, the posts, the fact check and the changes |
| `src/lib/post/posts.ts` | What a post is, its limits, and the posts made without Sarvam |
| `src/app/api/post/*` | `listen`, `name`, `write` and `change` |
| `src/components/post/Studio.tsx` | The whole visit, from talking to posting |
| `src/components/post/design.ts`, `Picture.tsx` | The seven designs, drawn at their real size |
| `src/components/post/PictureEditor.tsx`, `DesignTools.tsx` | The editor |

- Sarvam Saaras hears the person, Sarvam 105B asks and writes, Bulbul speaks the question, and transliteration writes the name in both scripts.
- The four posts are written at the same time, and each shows as soon as it is ready.
- Friends can make their own: every picture names `/post`, and the event page has a "Make your post" button.

## No made-up facts

In testing, Sarvam turned "my grandmother can't read" into "my blind grandmother". So a second request now compares every post with what the person said, line by line. Lines that say something new are cut. If the headline is wrong or too little is left, the post is written again.

- On ten test posts, checked three times each, it was right 29 times. One answer could not be read.
- On a second story it had not seen, it caught an invented fact 11 out of 12 times. It also doubted one harmless joke.
- It used to doubt true lines that name the event, and cut them 24 out of 24 times. The check is now told that the story happened there. In 36 later checks it cut 19 of 72 such lines, and caught an invented line 35 out of 36 times.
- It is good but not perfect, so people should read a post before they share it.

## A man or a woman

In Hindi, Marathi, Gujarati and Punjabi, a verb after "I" shows if the writer is a man or a woman. We don't know that, so Sarvam is told not to show it, and `src/lib/post/gender.ts` cuts lines that still do. For Marathi it knows a short list of verbs, because many other words end the same way. If the person's own words show it, the post can too. The idea comes from Abhinav's work in #77.

In 16 real posts in Hindi, Hinglish and Marathi, none guessed. Gujarati and Punjabi were only checked with example lines.

## Privacy

- Nothing a person says, types or uploads here is stored on our server. Their photo never leaves the device. The words stay in the browser tab, so that opening another app doesn't lose the post.
- What they say goes to Sarvam to be heard and written.
- The card ID, QR code, `/verify/` link and badge details are never put in a post or sent to Sarvam.
- Only a person with their own approved badge can put a badge on a picture. The other designs don't use the badge's shapes.

## Edge cases

- **Sarvam is down or busy:** the posts are made from the person's own words, with a "Try again" button.
- **Credits:** each address has a limit per minute, and all visitors together have a limit per day. In testing, Sarvam also refused requests when we sent many at once. One visit uses about ten requests to the language model, and Sarvam allows 60 a minute for the whole project. So all posts together use at most 40, and badges always have some left. A post takes its two requests, writing and checking, before it starts, so no request is wasted on a post that can't be finished. Script conversions have a shared limit too, at 30 a minute. After that, posts are made from the person's own words. The count is kept in memory and starts again when the server restarts.
- **Reload:** the work comes back, and posts that were still being written start again. Each badge has its own saved work.
- **Mixed languages:** Tamil mixed with English came out garbled, so only Hinglish is offered.
- LinkedIn does not promise to keep a filled-in caption, and some apps drop the caption of a shared picture. So the caption is always copied too.

## Not tested yet

A real phone, Safari, a real post on each platform, and a check of each language by someone who speaks it.
