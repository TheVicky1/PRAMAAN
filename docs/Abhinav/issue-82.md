# Issue 82: Moving post

On the last step of `/post`, people can now choose Picture or Video. The video is a little over 3 seconds long and is made from their own post, on their own device.

## What was built

| Part | Where |
|---|---|
| The scene | `src/components/post/motion.ts` |
| Preview, and making the file | `src/components/post/MovingPost.tsx` |
| Picture or Video choice | `src/components/post/FinishStep.tsx` |
| Encoder | `src/components/post/video.ts` (shared with the talking post from #74) |

## What the person sees

1. They finish a post as before.
2. Above the preview they tap Video. The video plays there, in the size of the platform they picked.
3. The button says "Making your video…" for a few seconds. Then they tap Share it or Save video. The caption works as it does for the picture.

That is two taps. Picture is still the default, and nothing about it changed.

## The video

| Time | What happens |
|---|---|
| 0.0 to 1.0 s | Their post is held for a moment, then turns like a card and shows two more designs |
| 1.0 to 1.7 s | The camera pulls back to a wall of their posters |
| 1.7 to 2.2 s | The posters move aside and one large card turns to the front |
| 2.2 to 3.2 s | It holds still: the event, their name in their own script and in English |

![Seven moments of the video](screenshots/issue-82-frames.jpg)

<img src="screenshots/issue-82-phone.jpg" width="280" alt="The last step on a phone, with Video chosen">

## How it works

- `moment(time)` says where every card is at a time. `drawFrame()` draws that on a canvas at any size. The preview and the saved file both call it, so they can't differ. The preview only shows whole frames.
- The four posters are the real designs. Each is turned into a picture once with `takePicture()`, and the pictures are moved. So all 10 scripts look as they do in the post.
- The posters are the person's own design, two more, and the "Big name" design at the end. The others get the same words and photo through `switchTemplate()`, in the event's colours.
- The file is made with the encoder from #74. `makeMovingVideo(size, seconds, draw)` gives it a drawing function, 30 frames a second, about 10 Mbps and no sound. The same fallbacks apply: a smaller MP4, then WebM, then `null`.
- A canvas can't draw a picture in depth. A turning card is drawn in 40 thin upright strips, each a little taller or shorter. `three` is not needed, so nothing new is downloaded for the turn.
- While a card turns, the frame is drawn 8 times a moment apart and mixed. That is the motion blur.
- The wall is the event's colour made darker, with the woven border along the top and bottom.

## Rules it keeps

- No badge is added. A badge is in the video only when it is the person's own design, which needs an approved badge.
- No card ID, QR code or `/verify/` link. The posters are the same pictures the post already has.
- Only the words of the post are used.
- The big picture changes 3 times in the whole video, so never more than 3 times in a second.
- When the phone asks for less motion, the preview shows the first picture and plays once after a tap on Play.
- No music and no sound.
- Nothing is uploaded.
- If the browser can't make the video, one line says so and the picture is offered as before.

## How it was checked

Tests in `tests/issue-82-motion.test.ts` and `tests/issue-74-video.test.ts` cover the timing, the sizes, the badge rule, the flashing rule and the safe way out.

In headless desktop Chrome, with a real post written by Sarvam:

| Platform | File | Time to make |
|---|---|---|
| WhatsApp | MP4, H.264, 1080 x 1920, 96 frames, 3.2 s, 2.9 MB | 8.6 s |
| LinkedIn | MP4, H.264, 1080 x 1350, 96 frames, 3.2 s, 2.8 MB | 8.4 s |
| X | MP4, H.264, 1080 x 1080, 96 frames, 3.2 s, 2.8 MB | 7.7 s |

The times include taking the four pictures. `ffmpeg` read every file without errors. A long Tamil name was not cut. With no video encoder, the page said so and Save picture still worked. With reduced motion, the preview waited for Play.

The video that says the name now sits under the same Video choice, below the buttons, so both videos are in one place. Checked in headless Chrome: its button is there under Video, gone under Picture, and both videos were made on the same page.

## Not done

- Not tested on a real iPhone or Android phone, and no real upload to LinkedIn, WhatsApp Status, Instagram or X. The issue asks for both, so this needs a check on a phone before it is called done.
- The time on a phone is not measured. Desktop took about 8 seconds.
- A WebM, which is the last fallback, may be refused by some apps.
- The "if there is time" items: a second style, the voice in the last second, and a badge on the wall.
- If someone changed the background colour of their post, the other designs still use the event's colours.
