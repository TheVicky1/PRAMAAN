# The post as a video

Choosing "Video" in the post studio used to give a 3-second clip of one picture. It now gives about 12 seconds with music, filled in with the person's own post.

## What it shows

1. The person's own post fills the screen, then turns into the other designs.
2. The view pulls back to a wall of those posters.
3. Three cards turn in the middle: the event (with its logo and host), the headline, and the short line. An empty one is left out and the video gets shorter.
4. It ends on the name in the person's script and in English, with the event under it.

## How it is made

Everything happens in the browser. There is no server work, no upload and no cost for each video.

- `motion.ts` decides where everything is at any moment and draws it. The preview and the file use the same drawing.
- `ReelCards.tsx` has the cards and the end title. Text is sized to fill its card.
- `music.ts` makes the music note by note. No recording is used, so there is no licence to clear. The bells land when a new card appears.
- `video.ts` writes the MP4. It is H.264 with AAC sound when the browser can do both.

A drawn template was chosen over an AI video model because names must be spelled right in every script, and because it is free and takes seconds.

## When something is missing

- No sound tools or no AAC: the same video without music.
- A logo that will not load: left out.
- A browser that can't make video: the picture stays, with a note that says so.
- The person changes something half way: the old video is stopped and a new one starts.
- Reduced motion: nothing moves until Play is pressed.
- Browsers block sound until a tap, so the preview is silent until "Hear it" is pressed. The saved file always has its sound.
