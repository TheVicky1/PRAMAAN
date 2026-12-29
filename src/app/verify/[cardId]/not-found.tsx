import Link from "next/link";
import { FullMessage } from "@/components/app/FullMessage";
import { PRIMARY } from "@/components/organiser/ui";

export default function CardNotFound() {
  return (
    <FullMessage title="No card found" text="PRAMAAN has no card for this code. The link may be cut off, or the card may not be real. Scan it again, or ask the organiser.">
      <Link href="/app" className={PRIMARY}>Go to the start page</Link>
    </FullMessage>
  );
}
