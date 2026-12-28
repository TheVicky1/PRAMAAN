import { notFound, redirect } from "next/navigation";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

/** "My badges" links here. The studio is a full page of its own, without the platform's menu. */
export default async function MakePostPage({ params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = await params;
  if (!isValidUuid(cardId)) notFound();
  redirect(`/post?badge=${cardId}`);
}
