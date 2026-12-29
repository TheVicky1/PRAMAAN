"use client";

import Link from "next/link";
import { FIRST_BADGE } from "@/components/app/platform-links";
import { useMe } from "@/components/app/me";

/** The first step for a new visitor, and the way back for someone with a badge. */
export function HeroStart() {
  const me = useMe();
  return (
    <Link href={me ? `/participate/${me.eventId}` : FIRST_BADGE} className="hand-drawn bg-ink px-7 py-3 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:py-2.5">
      {me ? "See your badge" : "Say your name"}
    </Link>
  );
}
