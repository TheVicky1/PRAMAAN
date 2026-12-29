/** Kept outside AppShell so server components can read it too. */
export const PLATFORM_LINKS = [
  {
    href: "/app/organiser",
    label: "Organiser",
    choice: "I’m an organiser",
    summary: "Create an event, share its link and approve badges.",
    action: "Run an event",
    art: { src: "/art/campus-counter.webp", width: 1600, height: 864 },
  },
  {
    href: "/app/participant",
    label: "Participant",
    choice: "I’m a participant",
    summary: "Find your badges, download them and make a post.",
    action: "Open my badges",
    art: { src: "/art/campus-microphone.webp", width: 1400, height: 875 },
  },
  {
    href: "/agnipariksha",
    label: "Agnipariksha",
    choice: "Agnipariksha",
    summary: "See how often AI gets Indian names right.",
    action: "See the scores",
    art: { src: "/art/campus-hacking.webp", width: 1400, height: 875 },
  },
] as const;

export const ORGANISER_HOME = "/app/organiser";
/** Goes to the event that is open for everyone to try. */
export const FIRST_BADGE = "/participate/demo";
/** Plays the saved journey of one of our made-up names. A real name never goes into a link. */
export const journeyLink = (madeUpName: string) => `/yatra#${madeUpName.toLowerCase().replace(/ /g, "-")}`;
export const SCOREBOARD = "/agnipariksha";
export const ADD_YOUR_NAME = "/agnipariksha/submit";

/** The menu on every page. `on` lists the pages that belong to each entry. */
export const NAV_LINKS = [
  { href: FIRST_BADGE, label: "Get a badge", on: ["/participate", "/event"] },
  { href: "/post", label: "Make a post", on: ["/post", "/app/participant/post"] },
] as const;

/** The menu on this phone. "Get a badge" goes to the event the phone already has a badge for. */
export const navLinks = (eventId?: string) =>
  NAV_LINKS.map((link) => (eventId && link.href === FIRST_BADGE ? { ...link, href: `/participate/${eventId}` } : link));
