import { fieldLabel, isNameField } from "@/components/organiser/badge-designs";
import { htmlLang } from "@/lib/languages";
import type { CardStatus, PublicVerifyResponse } from "@/types/pramaan";
import { HearName } from "./HearName";

const NOT_ISSUED = { label: "Not issued yet", meaning: "The organiser has not approved this card, so it can't be used.", look: "bg-mist text-ink" };
const STATUS: Record<CardStatus, { label: string; meaning: string; look: string }> = {
  valid: { label: "Valid", meaning: "This card is real and can be used.", look: "bg-[#0f7050] text-white" },
  revoked: { label: "Revoked", meaning: "The organiser cancelled this card. Don't accept it.", look: "bg-geru text-white" },
  expired: { label: "Expired", meaning: "This card was real, but its time is over.", look: "bg-signal text-ink" },
  pending: NOT_ISSUED,
  flagged: NOT_ISSUED,
};

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" });

/** What a scan shows. Runs on the server, so anything left out here never reaches the phone. */
export function VerifyResult({ card, checkedAt }: { card: PublicVerifyResponse; checkedAt: Date }) {
  const valid = card.status === "valid";
  // A card the organiser turned down before approving it was never issued, so it stays as private as a waiting one.
  const issued = valid || ((card.status === "revoked" || card.status === "expired") && card.issuedAt !== null);
  const { label, meaning, look } = issued ? STATUS[card.status] : NOT_ISSUED;
  const details = valid ? Object.entries(card.fields).filter(([field, value]) => value && !isNameField(field)) : [];
  const facts = [
    ...details.map(([field, value]) => [fieldLabel(field), value]),
    ["Event", card.eventName],
    ["Issued by", card.issuerName],
    ...(valid && card.issuedAt ? [["Issued on", when.format(new Date(card.issuedAt))]] : []),
  ];

  return (
    <div className="mx-auto max-w-xl">
      <div className={`hand-drawn px-6 py-5 ${look}`}>
        <h1 className="font-display text-[clamp(2.75rem,13vw,4.5rem)] leading-none">{label}</h1>
        <p className="mt-2.5 text-xl leading-snug">{meaning}</p>
      </div>
      <p className="mt-3 text-lg text-ink-soft">Checked {when.format(checkedAt)}</p>

      {issued && (
        <div className="mt-8 wrap-anywhere">
          <p lang={htmlLang(card.languageCode)} className="font-native text-[clamp(2rem,9vw,3rem)] font-bold leading-[1.35]">{card.fullNameNative}</p>
          {card.fullNameEn !== card.fullNameNative && <p className="text-2xl font-medium">{card.fullNameEn}</p>}
          {card.audioUrl && <HearName src={card.audioUrl} language={card.languageCode} />}
        </div>
      )}

      <dl className="mt-8 border-t-2 border-ink text-lg">
        {facts.map(([name, value]) => (
          <div key={name} className="grid gap-x-6 border-b-2 border-line py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-ink-soft">{name}</dt>
            <dd className="font-semibold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
