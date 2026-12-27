import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sarvam", () => ({
  transcribeSpeech: vi.fn(),
  structureFieldsFromSpeech: vi.fn(),
  transliterateName: vi.fn(),
  translateText: vi.fn(),
  synthesizeSpeech: vi.fn(),
  chatComplete: vi.fn(),
}));
vi.mock("@/lib/db/pool", () => ({ dbQuery: vi.fn() }));

import {
  READ_BACK_MAX_CHARS,
  applyFieldUpdates,
  assembleCorrectResponse,
  assembleIntakeResponse,
  captionBody,
  chunkSentences,
  composeReadBack,
  cutGraphemes,
  fallbackCaptionBody,
  isNameField,
  nameLookupKeys,
  nameSimilarity,
  namesLooselyMatch,
  normaliseStructured,
  parseFieldUpdates,
  pickNativeName,
  readBackTemplateEn,
  sanitiseDraft,
  spokenName,
  withTags,
  type CardDraft,
} from "@/lib/intake/voice-pipeline";
import { newDraft } from "@/lib/intake/draft-token";

const draft: CardDraft = {
  languageCode: "hi-IN",
  fullNameEn: "Aarav Sharma",
  fullNameNative: "आरव शर्मा",
  fields: { college: "IIT Delhi", role: "Mentor" },
};

describe("normaliseStructured", () => {
  it("keeps only event fields and computes what is missing", () => {
    const out = normaliseStructured(
      { fullNameEn: " Aarav  Sharma ", fields: { College: "IIT Delhi", phone: "999", role: " " } },
      ["name", "college", "role"]
    );
    expect(out).toEqual({
      fullNameEn: "Aarav Sharma",
      fields: { college: "IIT Delhi" },
      missingFields: ["role"],
    });
  });

  it("takes the name from fields when fullNameEn is empty, and reports a missing name", () => {
    expect(normaliseStructured({ fullNameEn: "", fields: { name: "Meera" } }, ["name"]).fullNameEn).toBe("Meera");
    expect(normaliseStructured({ fullNameEn: "", fields: {} }, ["Full Name", "team"]).missingFields).toEqual([
      "Full Name",
      "team",
    ]);
    expect(isNameField("fullNameEn")).toBe(true);
    expect(isNameField("college name")).toBe(false);
  });
});

describe("field-update parsing and whitelisting", () => {
  const allowed = ["college", "role"];

  it("accepts allowed keys, maps name keys to fullNameEn and ignores case", () => {
    const raw = 'Sure. {"updates": {"College": " NIT Trichy ", "name": "Arav Sharma"}}';
    expect(parseFieldUpdates(raw, allowed)).toEqual({
      fullNameEn: "Arav Sharma",
      fields: { college: "NIT Trichy" },
    });
  });

  it("drops keys that are not allowed, and non-string or empty values", () => {
    const raw = '{"updates": {"status": "valid", "fullNameNative": "x", "role": 5, "college": ""}}';
    expect(parseFieldUpdates(raw, allowed)).toBeNull();
    const mixed = '{"updates": {"status": "valid", "role": "Judge"}}';
    expect(parseFieldUpdates(mixed, allowed)).toEqual({ fields: { role: "Judge" } });
  });

  it("returns null for text, broken JSON, arrays and a missing updates object", () => {
    for (const raw of ["no json here", '{"updates": {', "[1,2]", '{"role": "Judge"}', '{"updates": []}']) {
      expect(parseFieldUpdates(raw, allowed)).toBeNull();
    }
  });

  it("applies only the named keys and leaves the native name alone", () => {
    const updated = applyFieldUpdates(draft, { fields: { role: "Judge" } });
    expect(updated).toEqual({ ...draft, fields: { college: "IIT Delhi", role: "Judge" } });
    expect(draft.fields.role).toBe("Mentor");
  });

  it("keeps the current name when the update is the same name", () => {
    const spaced = { ...draft, fullNameEn: "Aarav  Sharma" };
    expect(applyFieldUpdates(spaced, { fullNameEn: "Aarav Sharma", fields: {} }).fullNameEn).toBe("Aarav  Sharma");
    expect(applyFieldUpdates(draft, { fullNameEn: "Arav Sharma", fields: {} }).fullNameEn).toBe("Arav Sharma");
  });

  it("filters a client draft down to the event's fields", () => {
    const out = sanitiseDraft(
      { ...draft, fields: { College: "IIT Delhi", status: "valid", name: "Other", role: "r".repeat(300) } },
      ["name", "college", "role"]
    );
    expect(out.fields).toEqual({ college: "IIT Delhi", role: "r".repeat(200) });
    expect(out.fullNameEn).toBe(draft.fullNameEn);
  });
});

describe("read-back builder", () => {
  it("keeps the name out of the translatable template", () => {
    const template = readBackTemplateEn(draft.fields);
    expect(template.lead).toBe("Please listen and check your card. Name:");
    expect(template.tail).toEqual([
      "college: IIT Delhi.",
      "role: Mentor.",
      "If anything is wrong, say the correction.",
    ]);
    expect(`${template.lead}${template.tail.join("")}`).not.toContain("Aarav");
  });

  it("splits the tail into pieces that each fit one translate call", () => {
    const fields = Object.fromEntries(["a", "b", "c", "d", "e"].map((k) => [k, "v".repeat(200)]));
    const template = readBackTemplateEn({ ...fields, ["k".repeat(1200)]: "long key" });
    expect(template.tail).toHaveLength(7);
    for (const piece of template.tail) expect(piece.length).toBeLessThanOrEqual(900);
  });

  it("inserts the name between the parts and appends a follow-up", () => {
    const text = composeReadBack({ lead: "नाम:", tail: "कॉलेज: आईआईटी।" }, "आरव शर्मा", "आपकी भूमिका?");
    expect(text).toBe("नाम: आरव शर्मा. कॉलेज: आईआईटी। आपकी भूमिका?");
  });

  it("puts the English spelling right after the native name", () => {
    const parts = { lead: "नाम:", english: "अंग्रेज़ी में: Aarav Sharma.", tail: "कॉलेज: आईआईटी।" };
    expect(composeReadBack(parts, "आरव शर्मा")).toBe("नाम: आरव शर्मा. अंग्रेज़ी में: Aarav Sharma. कॉलेज: आईआईटी।");
    const long = composeReadBack({ ...parts, tail: "x".repeat(4000) }, "आरव शर्मा", "भूमिका?");
    expect(long.length).toBeLessThanOrEqual(READ_BACK_MAX_CHARS);
    expect(long).toContain("आरव शर्मा. अंग्रेज़ी में: Aarav Sharma. xxx");
    expect(long.endsWith(" भूमिका?")).toBe(true);
  });

  it("cuts an oversized follow-up instead of the names", () => {
    const parts = { lead: "Name:", english: "In English: Aarav Sharma.", tail: "college: IIT." };
    const text = composeReadBack(parts, "आरव शर्मा", "क".repeat(5000));
    expect(text.length).toBeLessThanOrEqual(READ_BACK_MAX_CHARS);
    expect(text.startsWith("Name: आरव शर्मा. In English: Aarav Sharma. ककक")).toBe(true);
  });

  it("never returns more than the TTS limit", () => {
    const text = composeReadBack({ lead: "Name:", tail: "x".repeat(4000) }, "Aarav", "Your role?");
    expect(text.length).toBe(READ_BACK_MAX_CHARS);
    expect(READ_BACK_MAX_CHARS).toBeLessThan(2500);
    // The tail is what gets shortened. The name and the follow-up stay whole.
    expect(text.startsWith("Name: Aarav. xxx")).toBe(true);
    expect(text.endsWith("x Your role?")).toBe(true);
  });
});

describe("cutGraphemes", () => {
  it("never cuts inside a combining sequence or a surrogate pair", () => {
    expect(cutGraphemes("abc", 5)).toBe("abc");
    expect(cutGraphemes("aनि", 2)).toBe("a");
    expect(cutGraphemes("aनिb", 3)).toBe("aनि");
    expect(cutGraphemes("a😀b", 2)).toBe("a");
    expect(cutGraphemes("शर्मा".repeat(100), 200).length).toBeLessThanOrEqual(200);
    expect(cutGraphemes("abc", 0)).toBe("");
  });

  it("is used for field values", () => {
    const value = "ab" + "😀".repeat(150);
    const out = normaliseStructured({ fullNameEn: "A", fields: { college: value } }, ["college"]);
    expect(out.fields.college.length).toBeLessThanOrEqual(200);
    expect(out.fields.college.endsWith("😀")).toBe(true);
  });
});

describe("namesLooselyMatch", () => {
  it("accepts spelling variants of the same name", () => {
    expect(nameSimilarity("Subhashree Panda", "Shubhashree Panda")).toBeGreaterThan(0.9);
    expect(namesLooselyMatch("Subhashree Panda", "Shubhashree Panda")).toBe(true);
    expect(namesLooselyMatch("Abhinav Singh", "abhinav sinh")).toBe(true);
    expect(namesLooselyMatch("Karthik Subramanian", "Kartik Subramaniyan")).toBe(true);
  });

  it("rejects a different person, also one who shares a surname", () => {
    expect(nameSimilarity("Aarav Sharma", "Suresh Sharma")).toBeLessThan(0.6);
    expect(namesLooselyMatch("Aarav Sharma", "Suresh Sharma")).toBe(false);
    expect(namesLooselyMatch("Meera Krishnamurthy", "Geeta Krishnamurthy")).toBe(false);
    expect(namesLooselyMatch("Aarav Sharma", "Mo Naam")).toBe(false);
    expect(namesLooselyMatch("Aarav Sharma", "")).toBe(false);
    expect(namesLooselyMatch("", "")).toBe(false);
  });
});

describe("pickNativeName", () => {
  const transcript = "ନମସ୍କାର, ମୋ ନାମ ଶୁଭଶ୍ରୀ ପଣ୍ଡା। ମୁଁ ଉତ୍କଳ ବିଶ୍ୱବିଦ୍ୟାଳୟରେ ପଢ଼େ।";
  const pick = (candidate: string, text = transcript) => pickNativeName(candidate, text, "Shubhashree Panda", "od-IN");

  it("accepts a name copied letter for letter from the transcript", () => {
    expect(pick("ଶୁଭଶ୍ରୀ ପଣ୍ଡା")).toBe("ଶୁଭଶ୍ରୀ ପଣ୍ଡା");
    expect(pick(' "ଶୁଭଶ୍ରୀ ପଣ୍ଡା।" ')).toBe("ଶୁଭଶ୍ରୀ ପଣ୍ଡା");
  });

  it("rejects anything the model changed, even by one letter", () => {
    expect(pick("ଶୁଭଶ୍ରୀ ପାଣ୍ଡେ")).toBeNull();
    expect(pick("ସୁଭଶ୍ରୀ ପଣ୍ଡା")).toBeNull();
  });

  it("rejects a copy that stops or starts in the middle of a word", () => {
    expect(pick("ଶୁଭଶ୍ରୀ ପଣ୍ଡ")).toBeNull();
    expect(pick("ଭଶ୍ରୀ ପଣ୍ଡା")).toBeNull();
    expect(pick("ଶୁଭଶ୍ରୀ ପଣ")).toBeNull();
  });

  it("rejects Latin text, empty answers, NONE and a partial name", () => {
    const tamil = "என் பெயர் Karthik Subramanian.";
    expect(pickNativeName("Karthik Subramanian", tamil, "Karthik Subramanian", "ta-IN")).toBeNull();
    expect(pick("NONE")).toBeNull();
    expect(pick("")).toBeNull();
    expect(pick("ପଣ୍ଡା")).toBeNull();
    expect(pick("ମୋ ନାମ ଶୁଭଶ୍ରୀ ପଣ୍ଡା")).toBeNull();
  });

  it("rejects digits and text in another script than the request language", () => {
    expect(pick("ଶୁଭଶ୍ରୀ ୧୨", "ମୋ ନାମ ଶୁଭଶ୍ରୀ ୧୨ ଅଟେ")).toBeNull();
    const hindi = "मेरा नाम आरव शर्मा है";
    expect(pickNativeName("आरव शर्मा", hindi, "Aarav Sharma", "od-IN")).toBeNull();
    expect(pickNativeName("आरव शर्मा", hindi, "Aarav Sharma", "hi-IN")).toBe("आरव शर्मा");
    expect(pickNativeName("आरव शर्मा", hindi, "Aarav Sharma", "mr-IN")).toBe("आरव शर्मा");
  });

  it("compares in NFC and ignores extra spaces, for nukta letters too", () => {
    const precomposed = "\u095E\u093E\u0924\u093F\u092E\u093E \u0959\u093E\u0928";
    const decomposed = "\u092B\u093C\u093E\u0924\u093F\u092E\u093E \u0916\u093C\u093E\u0928";
    const expected = precomposed.normalize("NFC");
    expect(pickNativeName(precomposed, `मेरा नाम ${decomposed} है`, "Fatima Khan", "hi-IN")).toBe(expected);
    expect(pickNativeName(decomposed, `मेरा नाम ${precomposed} है`, "Fatima Khan", "hi-IN")).toBe(expected);
    const spaced = "मेरा नाम \u092B\u093C\u093E\u0924\u093F\u092E\u093E \u00A0 \u0916\u093C\u093E\u0928 है";
    expect(pickNativeName(precomposed, spaced, "Fatima Khan", "hi-IN")).toBe(expected);
  });

  it("keeps a zero-width joiner that is part of the name", () => {
    const name = "ര\u0D3E\u0D1C\u0D7B ന\u0D3E\u0D2F\u0D30\u0D4D\u200D";
    expect(pickNativeName(name, `എന്റെ പേര് ${name} ആണ്`, "Rajan Nair", "ml-IN")).toBe(name.normalize("NFC"));
  });
});

describe("chunkSentences", () => {
  it("packs sentences into pieces under the limit, in order", () => {
    expect(chunkSentences(["a.", "b.", "c."], 900)).toEqual(["a. b. c."]);
    expect(chunkSentences(["aaaa.", "bbbb.", "cc."], 11)).toEqual(["aaaa. bbbb.", "cc."]);
    const long = ["x".repeat(203), "y".repeat(203), "z".repeat(203), "w".repeat(203), "v".repeat(203), "end."];
    const chunks = chunkSentences(long);
    expect(chunks.map((c) => c.length)).toEqual([815, 208]);
    expect(chunkSentences([])).toEqual([]);
  });
});

describe("pronunciation-fix substitution", () => {
  it("uses a whole-name fix, matched on either spelling without case", () => {
    const fixes = [{ original_name: "AARAV SHARMA", accepted_respelling: "आ-रव शर्मा" }];
    expect(spokenName("Aarav Sharma", "आरव शर्मा", fixes)).toBe("आ-रव शर्मा");
    const nativeFix = [{ original_name: "आरव शर्मा", accepted_respelling: "आरव शर्-मा" }];
    expect(spokenName("Aarav Sharma", "आरव शर्मा", nativeFix)).toBe("आरव शर्-मा");
  });

  it("replaces one word when the fix is for a surname", () => {
    const fixes = [{ original_name: "sharma", accepted_respelling: "शर-मा" }];
    expect(spokenName("Aarav Sharma", "आरव शर्मा", fixes)).toBe("आरव शर-मा");
  });

  it("returns the native name when no fix matches, and the first fix wins", () => {
    expect(spokenName("Aarav Sharma", "आरव शर्मा", [])).toBe("आरव शर्मा");
    const fixes = [
      { original_name: "Aarav Sharma", accepted_respelling: "new" },
      { original_name: "aarav sharma", accepted_respelling: "old" },
    ];
    expect(spokenName("Aarav Sharma", "आरव शर्मा", fixes)).toBe("new");
  });

  it("builds lookup keys from both spellings and their words", () => {
    expect(nameLookupKeys("Aarav Sharma", "आरव शर्मा")).toEqual([
      "aarav sharma",
      "aarav",
      "sharma",
      "आरव शर्मा",
      "आरव",
      "शर्मा",
    ]);
    expect(nameLookupKeys("", "")).toEqual([]);
  });
});

describe("captions", () => {
  it("falls back when the model line is empty or too long", () => {
    const fallback = fallbackCaptionBody("Sarvam Hackathon");
    expect(captionBody("", "Sarvam Hackathon")).toBe(fallback);
    expect(captionBody("y".repeat(300), "Sarvam Hackathon")).toBe(fallback);
    expect(fallback).toContain("Sarvam Hackathon");
  });

  it("strips quotes and model hashtags, then adds the event tags", () => {
    const body = captionBody('"Proud to mentor this year! #random"', "Sarvam Hackathon");
    expect(body).toBe("Proud to mentor this year!");
    expect(withTags(body, { hashtag: "#SarvamHack", socialHandles: "@sarvam" })).toBe(
      "Proud to mentor this year! #SarvamHack @sarvam"
    );
    expect(withTags(body, { hashtag: null, socialHandles: null })).toBe(body);
  });
});

describe("response assembly", () => {
  it("returns exactly the contract keys", () => {
    const intake = assembleIntakeResponse({
      signed: newDraft({ eventId: "e", source: "voice", draft }),
      transcript: "t",
      missingFields: [],
      followUpQuestion: null,
      readBackText: "r",
      readBackAudioBase64: null,
      socialCaptionEn: "e",
      socialCaptionNative: "n",
    });
    expect(Object.keys(intake).sort()).toEqual([
      "cardDraft",
      "draftToken",
      "followUpQuestion",
      "missingFields",
      "readBackAudioBase64",
      "readBackText",
      "socialCaptionEn",
      "socialCaptionNative",
      "transcript",
    ]);
    const correct = assembleCorrectResponse({ draft, signed: null, transcript: "t", readBackText: "r", readBackAudioBase64: "a" });
    expect(Object.keys(correct).sort()).toEqual(["draftToken", "readBackAudioBase64", "readBackText", "transcript", "updatedDraft"]);
  });
});
