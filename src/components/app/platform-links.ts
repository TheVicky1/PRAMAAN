/** Kept outside AppShell so server components can read it too. */
export const PLATFORM_LINKS = [
  {
    href: "/app/organiser",
    label: "Organiser",
    summary: "Create an event, share its link and approve badges.",
    action: "Run an event",
    art: { src: "/art/campus-counter.webp", width: 1600, height: 864 },
  },
  {
    href: "/participate/demo",
    label: "Participant demo",
    summary: "Make a sample badge by speaking. No account needed.",
    action: "Make a sample badge",
    art: { src: "/art/campus-microphone.webp", width: 1400, height: 875 },
  },
  {
    href: "/agnipariksha",
    label: "Agnipariksha",
    summary: "See how often AI gets Indian names right.",
    action: "See the scores",
    art: { src: "/art/campus-hacking.webp", width: 1400, height: 875 },
  },
] as const;
