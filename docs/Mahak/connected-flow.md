# One connected flow

Say your name once, and every page after that already knows you.

## What changed

| Step | Before | Now |
|---|---|---|
| Landing page | The main button opened the organiser sign-in | "Say your name" starts a badge. Someone with a badge sees "See your badge" |
| Waiting for approval | Nothing to do | "Been to the event already?" opens the studio for that event, with the name and language from the badge |
| Approval | Only shown on the badge page | Shown at the top of every page |
| Naam Yatra | No page linked to it | The landing page opens a saved journey to show how a name breaks. It ends with "Get your badge" |
| End of the name test | A dead end | Leads to the scores, and from there to a badge |
| Telling the story | Names were spelled the way Sarvam heard them | "Did I get these names right?" A tap fixes a teammate or college, and every post keeps that spelling |
| After making a post | A dead end | "Make another post", or a badge for people who have none |
| Scanning a valid badge | A dead end | "Get yours" for the same event |
| Organiser's event page | No way to see the participant's side | "Try it as a participant" and "See the public page" |

Every page now has the same header. The landing page has the same menu over its own artwork.

## One memory for the badge and the post

| Moment | Before | Now |
|---|---|---|
| Making a post while waiting | Lost when the tab closed, and empty again after the approval | Saved on the phone with the badge. After approval, "Put it on your post" opens the same post with the badge on it |
| Starting with a post | "Get your badge" asked for the name and language again | The badge opens already filled in. Only missing details, such as the college, are asked for |
| The approval | One small line at the top changed | A pink band on every page. The badge page shows Sent, Checked, Approved, and has "Hear my name" |
| Sharing | Two tools on the badge page | One studio. It offers "I'm going" for before the event, ready in one tap, and "What I did there" for once it has started |
| Microphone and language | Two looks, and each page asked for the language | The same button and picker. A language picked on one page is remembered on the other |

**My badges** opens without an account when this phone has a badge. It shows the newest badge with its post next to it and one main button. Other badges are short rows that open. An account is only needed to see badges on another phone. "Not you?" and signing out take every badge and post off the phone.

- `src/components/post/visit-store.ts` keeps the post. Only a badge that "Not you?" can remove keeps one after the tab is closed. Photos are not saved.
- `POST /api/name-intake` starts a badge from the name on a post. The person still checks it, and the organiser sees a note that there was no recording for this badge.

## How it works

- `src/components/app/me.ts` keeps the last badge opened on this phone: its id, status, language, both names and the event.
- `src/components/app/MeStrip.tsx` shows it with one next step. It asks for the badge's status every 15 seconds while it waits.
- `src/components/app/SiteHeader.tsx` is the header. The menu is hidden while a badge is being made, so nobody loses their work.
- `src/components/app/NextStep.tsx` is the box at the end of a page.
- `src/lib/post/names.ts` finds and replaces a name in the story. The names come from the same Sarvam request as the question, so there are no extra calls.
- The name test and its scores are no longer part of a visitor's way. The footer and the start page link to them.

## Privacy

- The name stays in the phone's storage. It is never put into a link.
- "Not you?" asks first and then takes the badge and its posts off the phone, so the next person starts fresh. A badge saved in an account is still there.
- Signing out clears the strip.
- The strip is hidden on the page that opens after a scan, so a volunteer never sees two names at once.
- "Get yours" carries only the event. It is not shown for a badge that is not valid.

Tests: `tests/connected-flow.test.ts`, `tests/one-memory.test.ts` and `tests/issue-72-post.test.ts`.

## Screenshots

![A name that breaks on the landing page](screenshots/connected-flow/names-break.jpg)
![Fixing a name in the studio](screenshots/connected-flow/fix-a-name.jpg)
![The waiting page](screenshots/connected-flow/waiting.jpg)
