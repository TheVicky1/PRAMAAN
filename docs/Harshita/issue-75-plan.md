# Issue #75: Participant Login & "My Badges", Implementation Plan

**Goal:** A participant can make an account, save a badge to it, and find that badge on any phone. From there they download it or make a post.

**Architecture:** One new page, `/app/participant`, inside the existing `AppShell`. It asks `GET /api/participant/me` who is logged in and shows either the login form or the badge list. The badge page (`SentStep`) gets one box for saving. All requests follow the contract in #73, so the screens can be built before those APIs are merged.

**Spec:** GitHub issue #75, with the contract in #73 and the hand-over in #72.

**Branch:** `feat/participant-dashboard`, from the latest `main`. Harshita makes every commit and raises the PR. **Freeze: 29 Dec, 6 PM IST.**

## Who we depend on

| Issue | What we need | Until it is merged |
| :--- | :--- | :--- |
| #73 Vicky | Six participant APIs, and `claimToken` in the reply of `POST /api/cards/confirm` | Build and test against a pretend server with the same replies. No sample data goes into the app |
| #72 Mahak | The page `/app/participant/post/[cardId]` | "Make your post" would open a 404, so #72 should merge first. If it is late, we leave the button out |
| #74 Abhinav | Nothing | |

**Merge order:** #73, then #72, then this one.

On 29 Dec at 3 AM, none of the three had a PR yet.

## Decisions

| Question | Decision | Why |
| :--- | :--- | :--- |
| Who is logged in | The page asks the API. It does not read the cookie itself | It then needs nothing from inside Vicky's code |
| Login form | Take the form out of `AuthPanel` and use it for both | One form to fix. The organiser page must look and work as today |
| Error messages | Our own words, chosen by status: 401, 409, 429 and the rest | The words in #73's replies are not agreed, and server faults must not be shown |
| Which badge is saved | Only the one the person pressed "Save your badge" on | Friends share phones. Saving every badge found on the phone could give one person's badge to another for good, because a saved badge can't move |
| Already logged in | Saved by itself after sending, as the issue says. The page names the account | On a shared phone people can see where it went |
| `claimToken` | Kept in `localStorage` for each card, removed once saved or refused for good. Never in a web address | Whoever has it can take the badge |
| Badge list | Each badge drawn in full with `IdCard`, buttons beside it | `CardDownloads` takes its picture from the drawing on the page |
| "Make your post" from the badge page | Goes through saving first when the badge is not in the account | #72 only opens for the owner |
| Sharing kit | `SocialShareKit`, `SharePicture` and `captions` stay as they are | Mahak builds on them |

## What people see

```
/app                                 /app/participant, logged in
+-------------------------------+    +----------------------------------+
| I'm an organiser              |    | My badges                        |
+---------------+---------------+    | Logged in as Asha. Log out       |
| I'm a         | Agnipariksha  |    |                                  |
| participant   |               |    | [badge   ]  Tech Fest   Approved |
+---------------+---------------+    | [with QR ]  [Make your post]     |
| Just looking? Make a sample   |    |             [PDF] [Picture]      |
| badge. No account needed.     |    |                                  |
+-------------------------------+    | [badge   ]  Hack Night  Waiting  |
                                     |  You can post once the organiser |
Badge page, after sending            |  approves it.                    |
+-------------------------------+    +----------------------------------+
| Waiting for the organiser     |
| Save your badge               |
| Find it on any phone.         |
| [Save your badge]             |
| You can also skip this.       |
+-------------------------------+
```

| Status | Words | Download | Make your post |
| :--- | :--- | :--- | :--- |
| valid | Approved | Yes | Yes |
| pending, flagged | Waiting for the organiser. You can post once they approve it | No | No |
| revoked | Not valid. Ask the organiser | No | No |
| expired | Expired | No | No |

A flagged badge says "waiting", the same as on the badge page today.

## Files

| File | Responsibility |
| :--- | :--- |
| `src/app/app/participant/page.tsx` | The page and its title |
| `src/components/participant/participant-api.ts` | The six requests and their error messages |
| `src/components/participant/claims.ts` | Keeps each `claimToken` on the phone |
| `src/components/participant/ParticipantHome.tsx` | Loading, login or badges; saves the badge the person came with |
| `src/components/participant/MyBadges.tsx` | The list, log out, empty page |
| `src/components/participant/SaveBadge.tsx` | The box on the badge page |
| `src/components/app/AuthForm.tsx` | The shared form, taken out of `AuthPanel.tsx` |
| Modify `AuthPanel.tsx` | Uses `AuthForm`; words unchanged |
| Modify `platform-links.ts`, `src/app/app/page.tsx` | The two choices and the demo link |
| Modify `ParticipantFlow.tsx`, `SentStep.tsx` | Keep the token; show `SaveBadge` and the links |
| Modify `IdCard.tsx` | Asks only for the card details it draws, so the list can use it |
| Modify `src/types/pramaan.ts` | `Participant`, `ParticipantCard`, and an optional `claimToken` on `ConfirmCardResponse`. If #73 merges first, use Vicky's types |
| `tests/issue-75-participant.test.ts`, `docs/Harshita/issue-75.md` | Tests and log |

## Tasks

### 1. Requests and tokens

- `register`, `logIn`, `logOut`, `whoAmI(): Promise<Participant | null>` (401 is null), `listBadges(): Promise<ParticipantCard[]>`, `saveBadge(claimToken)`.
- `claims.read(cardId)` and `claims.write(cardId, token | null)`. Blocked storage never breaks the page.
- [ ] Tests: each path and body matches #73. Login 401 says "The email or password is not right." Register 409 says "This email already has an account. Log in instead." 429 gives the wait. A 500 never shows the server's words.
- [ ] Tests: a token is removed after 200, 400 and 409, and kept after 429, 500 and no connection.

### 2. Login and register

- [ ] Take out `AuthForm`. The #16 tests must pass unchanged.
- [ ] Participant wording: "Log in to see your badges", "Your name", and a link to the sample badge.
- [ ] Tests: the form calls only `/api/participant/*`. The organiser form calls only `/api/auth/*`.

### 3. My badges

- [ ] Draw the list with the table above. Ask again when the person returns to the tab, so an approval shows up.
- [ ] If the login has ended, show the login form with a line saying so.
- [ ] No badges: say how to get one (the organiser's link) and offer the sample badge.
- [ ] Tests: every status, and that only an approved badge has a QR code, downloads and a post link.

### 4. Save your badge

- [ ] `ParticipantFlow` keeps the token when a badge is sent.
- [ ] Logged out: "Save your badge" opens `/app/participant?save=<cardId>`. After login the badge is saved, the address is cleaned, and the list opens.
- [ ] Logged in: saved by itself, then "Saved to Asha's account" with a link to My badges.
- [ ] 409: "This badge is already in another account." It still works from the event link.
- [ ] No token (an older badge): no save box. Everything else works as today.
- [ ] Approved badge: links near the top to My badges and to "Make your post". For an older badge the second one jumps to the sharing kit on the same page.
- [ ] Tests for each case. "Make another badge" removes the old token.

### 5. Start page

- [ ] "I'm an organiser" and "I'm a participant", with the sample badge link under them. The header menu says Organiser, Participant, Agnipariksha.
- [ ] The website's own demo links stay as they are.

### 6. Check and write up

- [ ] Tests, lint, types and production build, on the latest `main`.
- [ ] With #73 merged, in a real browser with a throwaway database: make a badge, create an account, log in from a second browser, see the badge, approve it, download it, open the post page.
- [ ] Log in as a participant and open `/app/organiser`, and the other way round. Each must still ask for its own login.
- [ ] 320, 390, 768 and 1440 px, keyboard only, and Safari's engine.
- [ ] Log, screenshots, checklist.

## Most likely to go wrong

1. **A friend's badge on a shared phone** is saved to the wrong account. Test: with two tokens on the phone, only the chosen one is sent.
2. **Connection drops while saving.** The token stays and there is a "Try again".
3. **Double tap on "Create account".** One request only.
4. **Phone storage is blocked.** The badge is still sent. If the token can't be kept, the save box is not shown.
5. **Several badges at once.** Each download has its own picture and file name.

## Questions for the team

- **Vicky:** Does `confirm` return a `claimToken` when the same badge is sent twice? A lost reply needs that. Which status does a bad or old token get? This plan expects 400.
- **Mahak:** Is the address still `/app/participant/post/[cardId]`, and can #72 merge before this?

## Not in this issue

Forgot password, removing a badge from an account, moving a badge to another account, and the post editor.
