import { MY_BADGES } from "@/components/participant/links";
import { ORGANISER_HOME, SCOREBOARD } from "./platform-links";

export interface Back {
  href: string;
  /** Where it goes, so nobody has to guess. */
  label: string;
}

const START: Back = { href: "/app", label: "Start page" };

/** One level up, for each page. The browser's own button goes to wherever someone was before, which may be another site. */
const UP: [path: RegExp, back: Back][] = [
  [/^\/app$/, { href: "/", label: "PRAMAAN home" }],
  [/^\/app\/organiser\/events\/./, { href: ORGANISER_HOME, label: "Your events" }],
  [/^\/app\/participant\/./, { href: MY_BADGES, label: "My badges" }],
  [/^\/agnipariksha\/./, { href: SCOREBOARD, label: "Agnipariksha" }],
  [/^\/verify\//, { href: "/", label: "PRAMAAN home" }],
];

/** Pages with steps draw the row themselves: there, back is one step. */
export const drawsOwnBack = (pathname: string) => pathname === "/app/organiser/events/new";

export const backFrom = (pathname: string): Back => UP.find(([path]) => path.test(pathname))?.[1] ?? START;
