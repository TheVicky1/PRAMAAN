/**
 * Real clips from our own test of Sarvam's voices on 27 December 2026. The people are made up.
 * `heard` is what the automatic check wrote down for exactly this clip.
 * Source: docs/Mahak/break-test/results.json
 */
export const JUDGE_CLIPS = [
  {
    id: "asha-latest",
    src: "/agnipariksha/asha-capitals-latest-1.mp3",
    label: "Voice 1",
    name: "Asha Rani",
    native: "आशा रानी",
    heard: "आरशा रानी",
    passed: false,
    fix: "The name was typed in capitals, as many ID cards print it. PRAMAAN now gives the voice the name in its own script.",
  },
  {
    id: "asha-public",
    src: "/agnipariksha/asha-capitals-public-1.mp3",
    label: "Voice 2",
    name: "Asha Rani",
    native: "आशा रानी",
    heard: "आशा रानी",
    passed: true,
    fix: "The same name in the same capitals, in another Sarvam voice.",
  },
  {
    id: "kumar",
    src: "/agnipariksha/kumar-public-1.mp3",
    label: "A short form",
    name: "Ramesh Kr. Yadav",
    native: "रमेश कुमार यादव",
    heard: "रमेश करकर यादव",
    passed: false,
    fix: "“Kr.” is short for Kumar, but the voice reads the letters. In Agnipariksha, the owner picks how it should sound.",
  },
] as const;
