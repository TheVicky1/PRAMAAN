# The talking post button

The last step of the studio has a new button: **Make a video that says my name**. It uses the voice and the video maker from #74.

## What the person sees

1. They tap the button. It takes a few seconds.
2. The video appears on the page. They can play it and hear their name first.
3. They tap **Share the video** or **Save as video**.

It takes two taps on purpose. Phones open their share sheet only soon after a tap, and making the video takes longer than that.

## Good to know

- Without a name, or in a browser that can't make videos, there is no button. The picture works as before.
- When the picture changes, the old video goes away, so nobody shares the wrong one.
- A WebM comes with a note that WhatsApp may not play it.
- The video is made on the person's phone. Only the name and the language go to our server.

## Fixes to the voice and the video

| Problem | Now |
|---|---|
| One person could use up all 1,000 voices of the day | One address can make 200 new ones a day. A whole college can share one address, so the limit is not smaller |
| Web addresses and joined sentences were spoken | They are refused. Names like Md.Rafi and K.R.Rao still work |
| Names with curly quotes or special hyphens were refused | They work |
| A frozen encoder meant 45 seconds of waiting and no video | After 8 seconds without progress the next format is tried |
| Posts and voices together could use 50 of Sarvam's 60 name conversions a minute | They share 30, and badges keep the rest |

A short sentence in plain letters can still pass as a name.

![The video, ready to play and share](screenshots/talking-post/video-ready.jpg)

Not tested yet: a real phone, Safari, and playing the video in WhatsApp.

Tests: `tests/issue-74-voice.test.ts` and `tests/issue-74-video.test.ts`.
