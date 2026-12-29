import { fieldLabel, isNameField } from "@/components/organiser/badge-designs";
import type { Captions } from "@/components/card/captions";
import type { CardStatus, ConfirmCardRequest, DocIntakeResponse, VoiceCorrectResponse, VoiceIntakeResponse } from "@/types/pramaan";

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
  /** Sarvam's captions, for the sharing kit. A letter has none, and a change drops them because they still say the old details. */
  captions: Captions | null;
  /** What a letter said about the spoken name. Null when no letter was added, or the badge changed after it. */
  letter: string | null;
}

export const fromVoice = (reply: VoiceIntakeResponse): Draft => ({
  token: reply.draftToken,
  card: reply.cardDraft,
  source: "voice",
  readBackText: reply.readBackText,
  readBackAudio: reply.readBackAudioBase64,
  readBackToken: reply.readBackToken ?? null,
  edits: {},
  captions: reply.socialCaptionEn && reply.socialCaptionNative ? { english: reply.socialCaptionEn, native: reply.socialCaptionNative } : null,
  letter: null,
});

/**
 * One line about the name on the letter. The server's notes are written for the organiser,
 * so only the name it read from the letter is taken out of them.
 */
export function letterNote({ prismConfidence, flagReasons }: Pick<DocIntakeResponse, "prismConfidence" | "flagReasons">): string {
  // Without a score the two names were never compared.
  if (prismConfidence === null) return "Your letter was added.";
  const differs = flagReasons.find((reason) => reason.startsWith("Prism confidence"))?.match(/document "(.*)"/);
  return differs
    ? `Your letter has the name “${differs[1]}”. Your badge keeps the name you said, and the organiser will check.`
    : "The name on your letter matches the name you said.";
}

/** `spoken` is true when the letter was added to a badge the person had already spoken. */
export const fromDocument = (reply: DocIntakeResponse, spoken = false): Draft => ({
  token: reply.draftToken,
  card: reply.cardDraft,
  source: "document",
  readBackText: reply.readBackText,
  readBackAudio: reply.readBackAudioBase64,
  readBackToken: reply.readBackToken ?? null,
  edits: {},
  captions: null,
  letter: spoken ? letterNote(reply) : null,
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
  captions: null,
  letter: null,
});

/** The read-back goes, because it still says the old details. */
export const afterTyping = (draft: Draft, edits: Edits): Draft => ({ ...draft, edits, readBackText: "", readBackAudio: null, readBackToken: null, captions: null, letter: null });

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

export const isWaiting = (status: CardStatus) => status === "pending" || status === "flagged";

/** Only a badge that is waiting or approved can be saved or downloaded. */
export const isLive = (status: CardStatus) => isWaiting(status) || status === "valid";

/**
 * How long to wait before asking about the badge again. An approved badge can still be
 * taken back, so it is asked about slowly. Null when nothing can change any more.
 */
export const askAgainIn = (status: CardStatus): number | null =>
  isWaiting(status) ? 10_000 : status === "valid" ? 60_000 : null;

const key = (eventId: string) => `pramaan-badge:${eventId}`;

/** Private browsing can refuse storage. The page still works, it just forgets when closed. */
export const savedBadge = {
  /** Every badge made on this phone, one for each event. */
  all: (): { eventId: string; cardId: string }[] => {
    try {
      return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index) ?? "")
        .filter((one) => one.startsWith(key("")))
        .map((one) => ({ eventId: one.slice(key("").length), cardId: localStorage.getItem(one) ?? "" }))
        .filter(({ cardId }) => cardId !== "");
    } catch {
      return [];
    }
  },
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

const captionKey = (cardId: string) => `pramaan-caption:${cardId}`;

/** Nothing on the server keeps the captions, and approval can come days later. */
export const savedCaptions = {
  read: (cardId: string): Captions | null => {
    try {
      const { english, native } = JSON.parse(localStorage.getItem(captionKey(cardId)) ?? "{}");
      return typeof english === "string" && typeof native === "string" ? { english, native } : null;
    } catch {
      return null;
    }
  },
  write: (cardId: string, captions: Captions | null) => {
    try {
      if (captions) localStorage.setItem(captionKey(cardId), JSON.stringify(captions));
      else localStorage.removeItem(captionKey(cardId));
    } catch {
      // The kit then uses a ready caption.
    }
  },
};
