import { writtenPost } from "@/components/post/visit-store";

export const MY_BADGES = "/app/participant";

/** The post studio from #72. It opens for an approved badge made on this phone or saved in the account. */
export const postEditor = (cardId: string) => `${MY_BADGES}/post/${cardId}`;

/** Opens the post they made while they were waiting, with the badge on it. */
export const postWithBadge = (cardId: string) => `/post?badge=${cardId}&put=1`;

/** The next step with an approved badge, in the same words on every page. Reads the phone. */
export function postStep(cardId: string, eventId: string): { href: string; label: string } {
  const post = writtenPost(cardId, eventId);
  if (!post) return { href: postEditor(cardId), label: "Make your post" };
  return post.design.template === "badge"
    ? { href: postEditor(cardId), label: "Open your post" }
    : { href: postWithBadge(cardId), label: "Put it on your post" };
}

/** Signs in first if needed, saves the badge, then opens the list. */
export const saveLink = (cardId: string) => `${MY_BADGES}?badge=${cardId}`;
