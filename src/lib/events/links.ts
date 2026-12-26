/** The link an organiser shares. `origin` may end in a slash. */
export function participantLink(eventId: string, origin: string): string {
  return `${origin.replace(/\/+$/, "")}/participate/${eventId}`;
}
