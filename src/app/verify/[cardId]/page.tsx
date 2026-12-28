import { notFound } from "next/navigation";
import { VerifyResult } from "@/components/card/VerifyResult";
import { HelpDesk } from "@/components/helpdesk/HelpDesk";
import { loadVerifyCard } from "@/lib/events/verify-card";

// Read on every scan, so a revoked card shows as revoked straight away.
export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: Promise<{ cardId: string }> }) {
  const card = await loadVerifyCard((await params).cardId);
  if (!card) notFound();
  return (
    <>
      <VerifyResult card={card} checkedAt={new Date()} />
      <div className="mx-auto mt-10 max-w-xl">
        <HelpDesk cardId={card.cardId} />
      </div>
    </>
  );
}
