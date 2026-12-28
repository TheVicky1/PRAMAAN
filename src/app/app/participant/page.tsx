import type { Metadata } from "next";
import { ParticipantHome } from "@/components/participant/ParticipantHome";
import { siteOrigin } from "@/lib/events/site-origin";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const metadata: Metadata = { title: "My badges | PRAMAAN" };

interface Props {
  searchParams: Promise<{ badge?: string | string[] }>;
}

export default async function ParticipantPage({ searchParams }: Props) {
  const { badge } = await searchParams;
  return (
    <ParticipantHome
      origin={await siteOrigin()}
      badge={typeof badge === "string" && isValidUuid(badge) ? badge : null}
    />
  );
}
