import Link from "next/link";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";

export default function EventNotFound() {
  return (
    <FullMessage title="This link doesn’t open an event" text="It may be cut off or out of date. Ask the organiser to send it again.">
      <Link href="/app" className={PRIMARY}>Go to the start page</Link>
    </FullMessage>
  );
}
