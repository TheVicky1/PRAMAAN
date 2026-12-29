import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";

export const metadata: Metadata = {
  title: "Page not found | PRAMAAN",
};

export default function NotFound() {
  return (
    <AppShell>
      <FullMessage title="This page isn’t here" text="The link may be mistyped, or the page may not be open yet.">
        <Link href="/app" className={PRIMARY}>Go to the start page</Link>
      </FullMessage>
    </AppShell>
  );
}
