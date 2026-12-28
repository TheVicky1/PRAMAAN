import type { Ref } from "react";
import { readableText } from "@/components/organiser/badge-colors";
import { BadgePreview, type BadgeHolder } from "@/components/organiser/BadgePreview";
import type { PublicEvent } from "@/lib/events/public-event";

/** The picture people post. It takes no card id, and shows no QR code or details. */
export function SharePicture({ event, holder, ref }: { event: PublicEvent; holder: BadgeHolder; ref?: Ref<HTMLDivElement> }) {
  const { accentColor } = event.themeConfig;
  return (
    // The colour is one level in, because the saved picture paints the outer level white.
    <div ref={ref} className="mx-auto w-full max-w-[26rem]">
      <div className="px-5 pb-5 pt-8 sm:px-8" style={{ background: accentColor }}>
        <BadgePreview event={event} issuerName={event.issuerName} holder={holder} hideDetails />
        <p className="mt-6 text-center font-display text-xl" style={{ color: readableText(accentColor) }}>Made with PRAMAAN</p>
      </div>
    </div>
  );
}
