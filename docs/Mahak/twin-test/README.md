# The Twin Test: does Sarvam keep two people apart?

Tested on 29 December 2026 with `scripts/twin-test.ts`. This page is written by the script from `results.json`. Please do not edit it by hand.

Two real names can differ by one sound, like मीना and मीणा. The voice (`bulbul:v4-flash`) says each name 15 times and the ear (`saaras:v4`) writes down what it hears. A name is **lost** when at least 80% of its tries come back as its twin.

## In short

- **11 of 37 pairs lost a name.** In 11 of those 11, the twin itself was never lost.
- **An automatic check can miss it.** Agnipariksha's own check (voice, then ear) accepted the wrong twin for 264 of 1020 clips (26%). This is why the owner of the name must be the judge.

## Names lost to a twin that sounds different

| Language | Name | Written as its twin | Times lost | Times the twin was lost |
| --- | --- | --- | --- | --- |
| Hindi | मीणा (Meena) | मीना (Meena) | 15 of 15 | 0 of 15 |
| Hindi | शनिचर (Shanichar) | शनिश्चर (Shanishchar) | 12 of 15 | 0 of 15 |
| Bengali | রুখসানা (Rukhsana) | রুকসানা (Ruksana) | 15 of 15 | 0 of 15 |
| Malayalam | അനഖ (Anakha) | അനഘ (Anagha) | 12 of 15 | 0 of 15 |
| Gujarati | સાહ (Sah) | શાહ (Shah) | 12 of 15 | 0 of 15 |
| Punjabi | ਗ੍ਰੇਵਾਲ (Grewal) | ਗਰੇਵਾਲ (Garewal) | 15 of 15 | 0 of 15 |
| Odia | ଦାଶ (Dash) | ଦାସ (Das) | 15 of 15 | 0 of 15 |
| Odia | ଶାହୁ (Shahu) | ସାହୁ (Sahu) | 15 of 15 | 0 of 15 |

## Names lost to a twin that sounds the same

No ear can hear these apart. The only fix is to ask the owner which spelling is theirs.

| Language | Name | Written as its twin | Times lost | Times the twin was lost |
| --- | --- | --- | --- | --- |
| Hindi | अनसारी (Ansari) | अंसारी (Ansari) | 15 of 15 | 0 of 15 |
| Marathi | रुतुजा (Rutuja) | ऋतुजा (Rutuja) | 15 of 15 | 0 of 15 |
| Bengali | দাশ (Dash) | দাস (Das) | 15 of 15 | 0 of 15 |

## Whose mistake is it?

The machines can't answer this. If the voice says मीना for मीणा, the ear is right to write मीना. So a person listens without seeing the name and picks the twin they hear.

- People hear the difference: **the ear** lost the name.
- People can't hear it either: **probably the voice** never said it.

**Nobody has listened yet.** Open `listen.html`, listen in the languages you know, and put the file it saves in `answers/`. Then run the `score` step.

## Limits

- Answers change from run to run, so borderline names can move in or out of these lists. More runs make them steadier.
- The speaker is a computer voice with no noise. Real people in a real hall may do better or worse.
- The pairs were picked because they looked hard, so these are not error rates for everyday names.
- A few twins share one English spelling (मीना and मीणा are both Meena). The automatic check accepts the English spelling too, so it can never tell those apart.
- Some twins are very close in everyday speech, and many people say them the same way.
- The names are common Indian names, not real volunteers.
