# Issue #105: Organiser workspace

Part 3 of 5 of the UI and UX revamp.

## What was solved
On a phone "Create event" was about 3,000 pixels down, and the badges waiting for approval were under two other sections.

## How
| Part | File |
|---|---|
| Events as cards with their own badge, "New event" first | `EventList.tsx` |
| New event in three steps, with Back and a preview | `EventStudio.tsx` |
| Event page with "Review badges" and "Share" | `EventTabs.tsx`, `events/[eventId]/page.tsx` |
| Approve always left, Revoke always right | `ReviewQueue.tsx` |

## Edge cases
- **Going back** keeps everything that was typed, because every step stays on the page.
- **A mistake in a field** opens the step it is on and points at it.
- **A double tap on Next** can't create the event, although both buttons are in the same place.
- **After the last flagged badge,** a button leads to the ones still pending.
- **The number on the tab** keeps counting while the link is being shared.
- **The badge editor and partner logos from #110** stay in the preview on every step. "Create event" on the last step opens the sharing options, and the back button closes them first.
- The number of waiting badges is read only for the organiser's own event.

## Proof
- `tests/issue-105-organiser.test.ts`.
- In a real browser at 1440, 390 and 360 pixels: create an event, go back and forward, approve, share.
