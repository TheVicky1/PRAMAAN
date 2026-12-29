import Link from "next/link";
import { redirect } from "next/navigation";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

/** The website links here. The event behind it is chosen in the server settings. */
export default function DemoPage() {
  const eventId = process.env.DEMO_EVENT_ID?.trim() ?? "";
  if (isValidUuid(eventId)) redirect(`/participate/${eventId}`);
  return (
    <FullMessage title="The demo event isn’t open yet" text="You can make your own event and try its link instead.">
      <Link href="/app/organiser" className={PRIMARY}>Create an event</Link>
    </FullMessage>
  );
}
