# Issue #73: Participant accounts

- Issue: [#73](https://github.com/TheVicky1/PRAMAAN/issues/73)
- Assignee: Vicky (`@TheVicky1`). Built by Abhinav (`@OfficialAbhinavSingh`) because #72 and #75 were waiting for it.
- Status: built, unit tested, and run from start to end against a production build and Postgres on 29 Dec 2026.

## 1. What was solved

A participant can make an account, save a badge to it, and see the badge on any phone. Making a badge still needs no login.

## 2. The APIs

The shapes are the ones in the issue.

| Request | Reply | Other replies |
| :--- | :--- | :--- |
| `POST /api/participant/register` `{ name, email, password }` | 201 `{ participant }` | 409 `EMAIL_TAKEN` |
| `POST /api/participant/login` `{ email, password }` | 200 `{ participant }` | 401 `WRONG_LOGIN` |
| `POST /api/participant/logout` | 200 `{ ok: true }` | |
| `GET /api/participant/me` | 200 `{ participant }` | 401 `NOT_LOGGED_IN` |
| `POST /api/participant/cards` `{ claimToken }` | 200 `{ cardId }` | 400 `CLAIM_INVALID`, 401, 404 `CARD_NOT_FOUND`, 409 `CARD_TAKEN` |
| `GET /api/participant/cards` | 200 `{ cards }`, newest first, up to 100 | 401 |

Errors are `{ error, code }`, and `error` can be shown to the person. Wrong input is 400, too many tries is 429 with `Retry-After`, a request from another website is 403.

`POST /api/cards/confirm` now also returns `claimToken`.

For the screens: `Participant` is in `src/lib/participant/session.ts` and `ParticipantCard` is in `src/lib/participant/cards.ts`. Import them with `import type`, because both files run on the server only.

## 3. Files

| File | Purpose |
| :--- | :--- |
| `src/lib/db/schema.sql` | `participants` table, `cards.participant_id` |
| `src/lib/auth/signed-token.ts` | Token signing, moved out of `draft-token.ts` so it can be shared |
| `src/lib/participant/session.ts` | The participant's cookie |
| `src/lib/participant/claim.ts` | The claim token |
| `src/lib/participant/cards.ts` | Saving and listing badges |
| `src/lib/participant/http.ts` | Limits, input checks and errors |
| `src/app/api/participant/*` | The routes |
| `tests/issue-73-participant.test.ts` | Tests |

## 4. How it works

**Two logins.** The cookies have different names, and every token here is signed with its kind in front (`participant-session:`, `card-claim:`, `card-draft:`), even though they share `AUTH_SECRET`. Organiser tokens have no kind. Putting the kind in front of a participant token gives a signature the organiser check accepts, but what is left can't be read as an organiser, so it is refused. There is a test for this.

**Whose badge it is.** The claim token is signed, holds only the card ID and lasts 90 days. It goes only to the phone that sent the badge. Saving is one `UPDATE` that works only if the badge has no owner or is already yours, so two people can't both get it.

**Passwords.** Same scrypt hashing as organisers. The limits are 10 wrong passwords a minute for one account, 30 logins and 20 sign-ups a minute from one address. The address limits are loose because people at an event share Wi-Fi. A correct password is not counted. An unknown email takes as long to refuse as a wrong password (34 ms and 33 ms here).

**Other websites.** A site could log a visitor in to its own account, and their badge would then be saved there. Requests that the browser marks as coming from another site are refused.

References: OWASP on [authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) (limit per account, same reply and time for unknown emails), [sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [cross-site requests](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## 5. Proof

A database with the old schema, an organiser and an approved badge was migrated twice. Then, on a production build:

- a badge was made without a login, saved, and seen on a second phone
- its status changed there after the organiser approved it
- a second person got 409 and saw nothing, and a card ID alone got 400
- organiser APIs refused the participant, and participant APIs refused the organiser
- organiser login, events, the old badge and its verify page still worked
- four sign-ups at once made one account, and two people saving one badge at once gave one 200 and one 409
- the public verify API shows nothing about the account

## 6. Known gaps

- Emails are not checked, because we can't send any. Someone can sign up with another person's email. They get no badges from it, but the real owner can't use that email.
- Sign-up says when an email already has an account. Hiding that needs email too.
- There is no "Forgot password" and no way to remove a badge from an account.
- Anyone who gets the claim token can save the badge until its holder does, so it must not go in a link or a post.
- Logging out clears the cookie on that phone. A copied cookie works until it expires, after 7 days. Organiser login is the same.
- scrypt runs at Node's default cost, which is lower than OWASP suggests today. It is shared with organiser login, so it should be raised for both together.
- Ten wrong tries a minute on one account also stop its owner for the rest of that minute.
- The limits are kept in memory and start again when the server restarts.
