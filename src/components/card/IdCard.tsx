import type { Ref } from "react";
import { QrCode } from "@/components/app/QrCode";
import { BadgeLanyard } from "@/components/organiser/BadgeLanyard";
import { BadgePreview, type BadgeHolder } from "@/components/organiser/BadgePreview";
import type { PublicEvent } from "@/lib/events/public-event";
import type { CardStatus } from "@/types/pramaan";

/** The organiser's badge design with a code that opens the live record. No code until it is approved. */
export function IdCard({ event, card, link, ref }: {
  event: PublicEvent;
  card: BadgeHolder & { status: CardStatus };
  /** The card's verify page. */
  link: string;
  /** The part that is downloaded. */
  ref?: Ref<HTMLDivElement>;
}) {
  const { primaryColor, accentColor, badgeStyle } = event.themeConfig;
  const centred = badgeStyle === "classic" || badgeStyle === "arch";
  const code = card.status === "valid" && (
    <div className={`mt-4 flex items-center gap-4 ${centred ? "flex-col text-center" : ""}`}>
      <QrCode value={link} label="QR code to check this card" className="size-32 shrink-0" />
      <p className="leading-snug text-balance">Scan to check this card</p>
    </div>
  );
  return (
    <div ref={ref} className="mx-auto w-full max-w-[22rem]">
      <BadgeLanyard primaryColor={primaryColor} accentColor={accentColor} />
      <BadgePreview event={event} issuerName={event.issuerName} holder={card} footer={code} />
    </div>
  );
}
