import { notFound } from "next/navigation";
import { NextStep } from "@/components/app/NextStep";
import { ServiceUnavailable } from "@/components/app/ServiceUnavailable";
import { VerifyResult } from "@/components/card/VerifyResult";
import { HelpDesk } from "@/components/helpdesk/HelpDesk";
import { eventOfCard, loadVerifyCard } from "@/lib/events/verify-card";

// Read on every scan, so a revoked card shows as revoked straight away.
export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: Promise<{ cardId: string }> }) {
  let card;
  try {
    card = await loadVerifyCard((await params).cardId);
  } catch {
    return (
      <ServiceUnavailable
        title="This badge can’t be checked right now"
        detail="We couldn’t reach the verification database. Please scan again in a moment."
      />
    );
  }
  if (!card) notFound();
  // Only a good badge invites others. Nothing about this person goes along.
  const eventId = card.status === "valid" ? await eventOfCard(card.cardId).catch(() => null) : null;
  return (
    <>
      <VerifyResult card={card} checkedAt={new Date()} />
      <div className="mx-auto mt-10 max-w-xl">
        <HelpDesk cardId={card.cardId} />
      </div>
      {eventId && (
        <div className="mx-auto mt-10 max-w-xl">
          <NextStep
            title="Get yours"
            text={`Going to ${card.eventName} too? Say your name in your own language and get a badge with it in two scripts.`}
            go={{ href: `/participate/${eventId}`, label: "Get your badge" }}
          />
        </div>
      )}
    </>
  );
}
