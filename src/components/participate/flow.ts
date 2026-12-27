import { fieldLabel, isNameField } from "@/components/organiser/badge-designs";
import type { ConfirmCardRequest, DocIntakeResponse, VoiceCorrectResponse, VoiceIntakeResponse } from "@/types/pramaan";

export type CardDraft = VoiceIntakeResponse["cardDraft"];
export type Edits = NonNullable<ConfirmCardRequest["edits"]>;

/** A badge the person is still checking. The read-back also asks for anything that is missing. */
export interface Draft {
  token: string;
  card: CardDraft;
  source: "voice" | "document";
  readBackText: string;
  readBackAudio: string | null;
  /** Gets the sound when it did not come with the badge. */
  readBackToken: string | null;
  /** What was typed on this phone. The server applies it on confirm. */
  edits: Edits;
}

export const fromVoice = (reply: VoiceIntakeResponse): Draft => ({
  token: reply.draftToken,
  card: reply.cardDraft,
  source: "voice",
  readBackText: reply.readBackText,
  readBackAudio: reply.readBackAudioBase64,
  readBackToken: reply.readBackToken ?? null,
  edits: {},
});

export const fromDocument = (reply: DocIntakeResponse): Draft => ({
  token: reply.draftToken,
  card: reply.cardDraft,
  source: "document",
  readBackText: reply.readBackText,
  readBackAudio: reply.readBackAudioBase64,
  readBackToken: reply.readBackToken ?? null,
  edits: {},
});

/** The server put the typed changes into this reply, so they are not kept twice. */
export const afterCorrection = (draft: Draft, reply: VoiceCorrectResponse): Draft => ({
  ...draft,
  token: reply.draftToken ?? draft.token,
  card: reply.updatedDraft,
  readBackText: reply.readBackText,
  readBackAudio: reply.readBackAudioBase64,
  readBackToken: reply.readBackToken ?? null,
  edits: {},
});

/** The read-back goes, because it still says the old details. */
export const afterTyping = (draft: Draft, edits: Edits): Draft => ({ ...draft, edits, readBackText: "", readBackAudio: null, readBackToken: null });

/** The badge as it will be sent. */
export const shownCard = ({ card, edits }: Pick<Draft, "card" | "edits">): CardDraft => ({
  ...card,
  fullNameEn: edits.fullNameEn ?? card.fullNameEn,
  fullNameNative: edits.fullNameNative ?? card.fullNameNative,
  fields: { ...card.fields, ...edits.fields },
});

export const detailFields = (fields: string[]) => fields.filter((field) => !isNameField(field));

export const missingLabels = (card: CardDraft, fields: string[]) => [
  ...(card.fullNameEn.trim() ? [] : ["Name"]),
  ...detailFields(fields).filter((field) => !card.fields[field]?.trim()).map(fieldLabel),
];

const key = (eventId: string) => `pramaan-badge:${eventId}`;

/** Private browsing can refuse storage. The page still works, it just forgets when closed. */
export const savedBadge = {
  read: (eventId: string) => {
    try {
      return localStorage.getItem(key(eventId));
    } catch {
      return null;
    }
  },
  write: (eventId: string, cardId: string | null) => {
    try {
      if (cardId) localStorage.setItem(key(eventId), cardId);
      else localStorage.removeItem(key(eventId));
    } catch {
      // Nothing to do.
    }
  },
};
