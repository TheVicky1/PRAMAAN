import Link from "next/link";
import { redirect } from "next/navigation";
import { PRIMARY, PageTitle } from "@/components/organiser/ui";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

/** The website links here. The event behind it is chosen in the server settings. */
export default function DemoPage() {
  const eventId = process.env.DEMO_EVENT_ID?.trim() ?? "";
  if (isValidUuid(eventId)) redirect(`/participate/${eventId}`);
  return (
    <>
      <PageTitle>The demo event isn&rsquo;t open yet</PageTitle>
      <p className="mb-6 mt-3 max-w-[44ch] text-xl leading-snug">You can make your own event and try its link instead.</p>
      <Link href="/app/organiser" className={PRIMARY}>Create an event</Link>
    </>
  );
}
