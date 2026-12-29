import type { ReactNode } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { FullMessage } from "@/components/app/FullMessage";
import { SCOREBOARD } from "@/components/app/platform-links";
import { SECONDARY } from "@/components/organiser/ui";

/** For private links. No menu, and never the name of whoever used this phone before. */
export function PageFrame({ children }: { children: ReactNode }) {
  return <AppShell menu={false}>{children}</AppShell>;
}

export function BadLink() {
  return (
    <PageFrame>
      <FullMessage
        title="This link does not work"
        text="Open the full link you were given after you sent your names. If it still does not work, ask the person who invited you."
      >
        <Link href={SCOREBOARD} className={SECONDARY}>See the scores</Link>
      </FullMessage>
    </PageFrame>
  );
}
