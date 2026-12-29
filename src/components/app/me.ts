"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { CardStatus, LanguageCode } from "@/types/pramaan";

/**
 * The badge this phone made last, so nobody has to say their name twice. It
 * stays on the phone and never goes into a link. "Not you?" forgets it, because
 * friends share phones.
 */
export interface Me {
  cardId: string;
  status: CardStatus;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  eventId: string;
  eventName: string;
  /** Approved, and the person has not opened it since. */
  news?: true;
}

const KEY = "pramaan-me";
const CHANGED = "pramaan-me-changed";

function raw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    // Private browsing can refuse storage. Every page works without it.
    return null;
  }
}

function parse(text: string | null): Me | null {
  try {
    const kept = JSON.parse(text ?? "null") as Me | null;
    return kept?.cardId && kept.eventId && kept.fullNameEn ? kept : null;
  } catch {
    return null;
  }
}

export const me = {
  read: () => parse(raw()),
  write: (next: Me | null) => {
    const text = next && JSON.stringify(next);
    if (text === raw()) return;
    try {
      if (text) localStorage.setItem(KEY, text);
      else localStorage.removeItem(KEY);
    } catch {
      return;
    }
    window.dispatchEvent(new Event(CHANGED));
  },
  /** Does nothing when the phone now remembers another badge. */
  update: (cardId: string, status: CardStatus | null) => {
    const kept = me.read();
    if (kept?.cardId !== cardId) return;
    if (!status) return me.write(null);
    const approvedNow = status === "valid" && (kept.news || kept.status === "pending" || kept.status === "flagged");
    me.write({ ...kept, status, news: approvedNow ? true : undefined });
  },
  /** They have seen that it is approved. */
  seen: (cardId: string) => {
    const kept = me.read();
    if (kept?.cardId !== cardId || !kept.news) return;
    me.write({ ...kept, news: undefined });
  },
};

function subscribe(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener("storage", changed);
  };
}

export function useMe(): Me | null {
  const text = useSyncExternalStore(subscribe, raw, () => null);
  return useMemo(() => parse(text), [text]);
}
