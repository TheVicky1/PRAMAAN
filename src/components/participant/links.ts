export const MY_BADGES = "/app/participant";

/** The post studio from #72. It opens for an approved badge made on this phone or saved in the account. */
export const postEditor = (cardId: string) => `${MY_BADGES}/post/${cardId}`;

/** Opens the post they made while they were waiting, with the badge on it. */
export const postWithBadge = (cardId: string) => `/post?badge=${cardId}&put=1`;

/** Signs in first if needed, saves the badge, then opens the list. */
export const saveLink = (cardId: string) => `${MY_BADGES}?badge=${cardId}`;
