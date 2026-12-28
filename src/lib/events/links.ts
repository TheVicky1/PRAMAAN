/** `origin` may end in a slash. */
const at = (origin: string, path: string) => `${origin.replace(/\/+$/, "")}${path}`;

/** The link an organiser shares. */
export const participantLink = (eventId: string, origin: string) => at(origin, `/participate/${eventId}`);

/** What a card's QR code holds. Never put this in a post. */
export const cardLink = (cardId: string, origin: string) => at(origin, `/verify/${cardId}`);

/** The public page every post links to. */
export const eventLink = (eventId: string, origin: string) => at(origin, `/event/${eventId}`);
