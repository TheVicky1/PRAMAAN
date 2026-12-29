import Link from "next/link";
import { PageTitle, SECONDARY } from "@/components/organiser/ui";

export default function CardNotFound() {
  return (
    <>
      <PageTitle>No card found</PageTitle>
      <p className="mt-3 max-w-[44ch] text-xl leading-snug">
        PRAMAAN has no card for this code. The link may be cut off, or the card may not be real. Scan it again, or ask the organiser.
      </p>
      <Link href="/app" className={`mt-7 inline-block ${SECONDARY}`}>Go to the start page</Link>
    </>
  );
}
