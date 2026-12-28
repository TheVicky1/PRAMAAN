# Issue #75: Participant Login & "My Badges"

- **Issue:** [#75](https://github.com/TheVicky1/PRAMAAN/issues/75)
- **PR:** [#80](https://github.com/TheVicky1/PRAMAAN/pull/80)
- **Assignee:** Harshita Gupta (`@CodedStars-hub`)
- **Branch:** `feat/participant-dashboard`
- **Status:** Implemented. #78 (#73) is merged and included. Merge after #79 (#72)

---

## 1. What Was Solved
A participant could only find their badge on the phone that made it. They can now make an account, save a badge to it, and open it on any phone to download it or make a post. Making a badge still needs no account.

## 2. Files Created & Modified

| File | Purpose |
| :--- | :--- |
| `src/app/app/participant/page.tsx` | The page |
| `src/components/participant/ParticipantHome.tsx`, `MyBadges.tsx` | Sign in, saving, and the list |
| `src/components/participant/SaveBadge.tsx` | "Save your badge" on the badge page |
| `src/components/participant/participant-api.ts`, `claims.ts`, `links.ts` | The six requests, the token kept on the phone, addresses |
| `src/components/app/AuthForm.tsx` | The form taken out of `AuthPanel.tsx`; both sign-ins use it |
| `src/app/app/page.tsx`, `platform-links.ts` | "I'm an organiser", "I'm a participant" and the sample badge |
| `src/components/participate/` | Keeps the token, shows the box and links. Clearer waits and a Safari fix in `participate-api.ts` |
| `src/components/card/IdCard.tsx`, `src/components/organiser/ui.tsx` | Accept what the new pages have; nothing looks different |
| `tests/issue-75-participant.test.ts` | Tests |

## 3. Approach
- **The page asks `GET /api/participant/me`** who is signed in, so it depends only on the contract in #73.
- **Only the chosen badge is saved**, never every badge on the phone. Friends share phones, and a saved badge can't be moved.
- **Saved without asking only right after sending.** Later, someone else may be signed in, so the page asks "Save it to Asha's account?" first.
- **The `claimToken` never goes into an address.** It is removed once it is used or can never work.
- **Errors use our own words**, chosen by status. Server messages are not shown.

## 4. Fallbacks & Edge Cases
1. **Lost connection while saving:** the token stays, with "Try again".
2. **Badge already in another account (409):** a message. It still works from the event link.
3. **Older badges:** no box. "Make your post" still works on the phone that made them.
4. **Session ended:** the form comes back and says so.
5. **Approved while the page was in the background:** the list updates when the person returns.
6. **Found in the trial:** two very quick taps on "Create account" sent two requests. Now one, for organisers too.
7. **Found in the trial:** Safari reports an empty reply differently, so signing out looked like a lost connection. This was in the shared request code from #17.

## 5. Downstream Usage Notes
- **#73:** a bad or old token should get 400, 404 or 410. `confirm` should return a `claimToken` again when the same badge is sent twice.
- **#72:** "Make your post" opens `/app/participant/post/[cardId]`, which needs no account on the phone that made the badge. Until #79 is merged, the button leads to a "not found" page. Both PRs add this button in `SentStep.tsx`; keep the one inside `<nav aria-label="Your badge">`.
- `SocialShareKit`, `SharePicture` and `captions.ts` were not changed.

## 6. Verification
- `npm test`: 46 files, 750 tests passed, with #78 included. Typecheck and lint: 0 errors. Production build: succeeded.
- Production build, throwaway Postgres and **a pretend version of the #73 APIs**, in Chromium and in WebKit (Safari's engine): send a badge, make an account, see the badge from a second browser, approval, PNG and PDF downloads, a second badge saved by itself, lost connection, wrong password, taken email, 409, ended session, older badge. No sideways scroll at 320, 390, 768 and 1440 px.
- With the real #73 APIs, the journey passes in both browser engines on a real database: make an account, save, open from a second browser, approval, download, a second badge saved by itself, sign out, taken email. The same email can have both kinds of account, and neither sign-in opens the other.
- With #79 (the post page from #72) merged in a copy: 803 tests, types and build pass. "Make your post" opens the studio from the badge page and from My badges on another phone, in both browser engines.
- After the review of #80, tried in both browser engines with #78 and #79: the "Make a post" link on `/app`; a failed save followed by another person signing in saves nothing to them; the page follows an account changed in another tab; an approval shows within about 10 seconds; "Too many tries" after 10 wrong passwords; saving with storage blocked.
- **Not tested:** real phones.
- Screenshots: `docs/Harshita/screenshots/issue-75/`
