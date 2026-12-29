# Issue #101: New favicon

## What was solved
The browser tab showed a placeholder icon, a yellow square with a triangle. It now shows a red stamp with प्र, the first letters of प्रमाण (proof).

## How
| File | Used for |
|---|---|
| `src/app/icon.svg` | Browser tab and bookmarks |
| `src/app/apple-icon.png` | iPhone home screen, 180 × 180 |
| `public/brand/pramaan-stamp.svg`, `.png` | Full stamp with words, for slides, forms and social media |

Next.js finds the two icon files by name and links them on every page, so no page code changed.

## Edge cases
- **Small sizes:** the words around the full stamp can't be read in a tab, so the icon leaves them out and makes प्र bigger.
- **Missing fonts:** all letters are saved as shapes, so they look the same on every device.
- **iPhone:** iOS fills see-through areas with black, so this version has a plain cream background.

## Proof
- `/icon.svg` and `/apple-icon.png` load, and the home page links to both.
- Lint, types, tests and production build pass.
