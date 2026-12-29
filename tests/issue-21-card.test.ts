import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { QrCode } from "@/components/app/QrCode";
import { X_LIMIT, lengthOnX, readyCaptions, shareLinks } from "@/components/card/captions";
import { fileName, pdfPage } from "@/components/card/export";
import { IdCard } from "@/components/card/IdCard";
import { newDesign } from "@/components/post/design";
import { Picture } from "@/components/post/Picture";
import { goingPost } from "@/lib/post/posts";
import { afterCorrection, afterTyping, fromDocument, fromVoice, savedCaptions } from "@/components/participate/flow";
import { cardLink, eventLink } from "@/lib/events/links";
import type { PublicEvent } from "@/lib/events/public-event";
import { SUPPORTED_LANGUAGES, type CardStatus, type DocIntakeResponse, type EventThemeConfig, type PublicVerifyResponse, type VoiceCorrectResponse, type VoiceIntakeResponse } from "@/types/pramaan";

const CARD_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const event: PublicEvent = {
  id: "11111111-1111-4111-8111-111111111111", name: "Vaigai Hack Night", logoUrl: null, hashtag: "#Vaigai", socialHandles: "@vaigai", issuerName: "Meena",
  themeConfig: { primaryColor: "#0b6f67", accentColor: "#ffc72c", badgeStyle: "arch", fields: ["name", "college", "blood group"] },
};
const card = (status: CardStatus): PublicVerifyResponse => ({
  cardId: CARD_ID, status, eventName: event.name, issuerName: "Meena", issuedAt: null, languageCode: "ta-IN",
  fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: { college: "IIT Madras", "blood group": "B+" }, audioUrl: null,
});
const link = cardLink(CARD_ID, "https://pramaan.example/");
const styled = (badgeStyle: EventThemeConfig["badgeStyle"]) => ({ ...event, themeConfig: { ...event.themeConfig, badgeStyle } });

describe("the ID card", () => {
  it.each(["minimal", "modern", "classic", "woven", "arch", "bold"] as const)("carries a code for its verify page in the %s design", (style) => {
    expect(link).toBe(`https://pramaan.example/verify/${CARD_ID}`);
    const code = renderToStaticMarkup(h(QrCode, { value: link, label: "" })).match(/<path d="([^"]+)"/)![1];
    const html = renderToStaticMarkup(h(IdCard, { event: styled(style), card: card("valid"), link }));
    expect(html).toContain(code);
    for (const text of ["Kartik Rao", "கார்த்திக்", "IIT Madras", "B+"]) expect(html).toContain(text);
  });

  it.each(["pending", "flagged", "revoked", "expired"] as const)("has no code when it is %s", (status) => {
    expect(renderToStaticMarkup(h(IdCard, { event, card: card(status), link }))).not.toContain("QR code");
  });
});

describe("the files", () => {
  it("are named safely, in any script", () => {
    expect(fileName(["Vaigai/Hack: Night", "கார்த்திக் ராவ்"], "pdf")).toBe("Vaigai-Hack-Night-கார்த்திக்-ராவ்.pdf");
    expect(fileName(["../"], "png")).toBe("badge.png");
  });

  it("make a PDF of one A6 page whose index points at every part", () => {
    const text = Buffer.from(pdfPage(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 1240, 2000)).toString("latin1");
    expect(text).toMatch(/^%PDF-1\.4/);
    expect(text).toContain("/MediaBox [0 0 297.64 419.53]");
    expect(text.slice(Number(text.match(/startxref\n(\d+)/)![1])).startsWith("xref")).toBe(true);
    const starts = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((match) => Number(match[1]));
    expect(starts.map((start) => text.slice(start, start + 7))).toEqual([1, 2, 3, 4, 5].map((n) => `${n} 0 obj`));
    // Taller than the page, so the height decides and it stays inside the margins.
    expect(text).toMatch(/q 246\.05 0 0 396\.85 25\.80 11\.34 cm/);
  });
});

describe("the sharing kit", () => {
  const page = eventLink(event.id, "https://pramaan.example");
  const holder = { languageCode: "ta-IN", fullNameEn: "Kartik Rao", fullNameNative: "கார்த்திக் ராவ்", fields: { "blood group": "B+" } } as const;
  // Sharing happens in the post studio, and this is the picture that goes out.
  const { headline, detail } = goingPost(event.name, "ta-IN", "english");
  const kit = renderToStaticMarkup(h(Picture, { design: newDesign("badge"), platform: "linkedin", facts: { event, holder, headline, detail, site: "pramaan.example/post" } }));

  it("never shows the card's page, its code or its details", () => {
    expect(kit).toContain("Kartik Rao");
    for (const secret of ["/verify/", CARD_ID, "<path d=\"M4 4h", "Scan to", "B+", "Blood group"]) expect(kit).not.toContain(secret);
    for (const url of Object.values(shareLinks("Hello", page))) {
      expect(decodeURIComponent(url)).toContain(`https://pramaan.example/event/${event.id}`);
      expect(decodeURIComponent(url)).not.toContain("/verify/");
    }
  });

  it("keeps hashtags, new lines and Indian scripts in the links", () => {
    const caption = "என் பேட்ஜ் & more #Vaigai\n@vaigai";
    const { whatsapp, x } = shareLinks(` ${caption} `, page);
    expect(new URL(whatsapp).searchParams.get("text")).toBe(`${caption}\n${page}`);
    expect(new URL(x).searchParams.get("text")).toBe(caption);
    expect(new URL(x).searchParams.get("url")).toBe(page);
  });

  it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("has a ready caption in %s", (code) => {
    const { english, native } = readyCaptions(event, code);
    for (const caption of [english, native]) {
      expect(caption).toMatch(/Vaigai Hack Night.* #Vaigai @vaigai$/);
      expect(lengthOnX(caption)).toBeLessThan(X_LIMIT);
    }
    expect(native).not.toBe(english);
  });
});

describe("captions kept on the phone", () => {
  const cardDraft = { languageCode: "ta-IN", fullNameEn: "K", fullNameNative: "க", fields: {} } as const;
  const voice = { cardDraft, draftToken: "t", readBackText: "", readBackAudioBase64: null, socialCaptionEn: "Hi", socialCaptionNative: "வணக்கம்" } as unknown as VoiceIntakeResponse;

  it("come from the voice reply only", () => {
    expect(fromVoice(voice).captions).toEqual({ english: "Hi", native: "வணக்கம்" });
    expect(fromVoice({ ...voice, socialCaptionEn: "" }).captions).toBeNull();
    expect(fromDocument(voice as unknown as DocIntakeResponse).captions).toBeNull();
  });

  it("are dropped after a spoken or typed change, because they say the old details", () => {
    const reply = { updatedDraft: cardDraft, draftToken: "t2", readBackText: "", readBackAudioBase64: null } as unknown as VoiceCorrectResponse;
    expect(afterCorrection(fromVoice(voice), reply).captions).toBeNull();
    expect(afterTyping(fromVoice(voice), { fields: { role: "Speaker" } }).captions).toBeNull();
  });

  it("survive closing the page, and broken or blocked storage", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) });
    savedCaptions.write(CARD_ID, { english: "Hi", native: "வணக்கம்" });
    expect(savedCaptions.read(CARD_ID)).toEqual({ english: "Hi", native: "வணக்கம்" });
    kept.set([...kept.keys()][0], "{broken");
    expect(savedCaptions.read(CARD_ID)).toBeNull();
    savedCaptions.write(CARD_ID, null);
    expect(kept.size).toBe(0);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(() => savedCaptions.write(CARD_ID, { english: "", native: "" })).not.toThrow();
    expect(savedCaptions.read(CARD_ID)).toBeNull();
    vi.unstubAllGlobals();
  });
});
