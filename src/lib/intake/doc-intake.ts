// Document intake pipeline: Document AI text -> 105B fields -> Prism name
// check and second model opinion -> card row. The upload only ever lives in
// memory and is wiped in `finally`.

import { dbQuery } from "@/lib/db/pool";
import {
  SarvamApiError,
  chatComplete,
  extractDocument,
  transliterateName,
  verifyMatchWithPrism,
} from "@/lib/sarvam";
import { secondOpinionComplete } from "@/lib/sarvam/token-factory";
import type { DocIntakeResponse, LanguageCode } from "@/types/pramaan";
import {
  buildExtractionMessages,
  cardFieldNames,
  cleanName,
  compareReadings,
  decideStatus,
  isEntirelyInScript,
  mergeFields,
  nameSimilarity,
  parseDocReading,
  prismFlagReason,
  sanitiseNameForPrism,
  scriptNameOf,
  type DocReading,
} from "./doc-fields";

export const ALLOWED_DOC_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;

/**
 * Uploads allowed per minute from one IP, across all events. A whole venue
 * can sit behind one address, so this is well above one person's needs.
 */
export const DOC_INTAKE_RATE_LIMIT = 20;

/**
 * A native name printed on the document is used only if, turned into English
 * letters, it is at least this similar to the document's English name.
 */
export const PRINTED_NATIVE_MIN_SIMILARITY = 0.6;

export const SECOND_CHECK_FAILED_REASON =
  "Second model check could not run, fields were read by one model only";

export interface DocUpload {
  /** Set to null once the pipeline has released the upload. */
  bytes: Buffer | null;
  mimeType: string;
}

export interface SpokenDraft {
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
}

export interface DocIntakeInput {
  upload: DocUpload;
  eventId: string;
  languageCode: LanguageCode;
  spokenDraft: SpokenDraft | null;
}

export interface DocIntakeDeps {
  extractDocument: typeof extractDocument;
  chatComplete: typeof chatComplete;
  secondOpinionComplete: typeof secondOpinionComplete;
  verifyMatchWithPrism: typeof verifyMatchWithPrism;
  transliterateName: typeof transliterateName;
  dbQuery: typeof dbQuery;
}

const defaultDeps: DocIntakeDeps = {
  extractDocument: (p) => extractDocument(p),
  chatComplete: (p) => chatComplete(p),
  secondOpinionComplete: (p) => secondOpinionComplete(p),
  verifyMatchWithPrism: (p) => verifyMatchWithPrism(p),
  transliterateName: (p) => transliterateName(p),
  dbQuery: (text, params) => dbQuery(text, params),
};

export class DocIntakeError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "DocIntakeError";
    this.status = status;
    this.code = code;
  }
}

/** True when the first bytes match the declared type. */
export function matchesDeclaredType(bytes: Buffer, mimeType: string): boolean {
  const type = mimeType.split(";")[0]?.trim().toLowerCase();
  if (type === "application/pdf") return bytes.subarray(0, 4).toString("latin1") === "%PDF";
  if (type === "image/png") return bytes.subarray(0, 4).toString("hex") === "89504e47";
  if (type === "image/jpeg") return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  return false;
}

/** Overwrites the upload with zeros and drops the reference. Safe to call twice. */
export function releaseUpload(upload: DocUpload): void {
  if (upload.bytes) {
    upload.bytes.fill(0);
    upload.bytes = null;
  }
}

function sarvamFailure(err: unknown, what: string, code: string): DocIntakeError {
  const timedOut = err instanceof SarvamApiError && err.status === 504;
  return new DocIntakeError(
    timedOut ? `${what} timed out. Please try again.` : `${what} failed. Please try again.`,
    timedOut ? 504 : 502,
    code
  );
}

async function loadEventFields(eventId: string, db: DocIntakeDeps["dbQuery"]): Promise<string[]> {
  const result = await db<{ theme_config: { fields?: unknown } | null }>(
    "SELECT theme_config FROM events WHERE id = $1",
    [eventId]
  );
  if (result.rows.length === 0) {
    throw new DocIntakeError("Event not found", 404, "EVENT_NOT_FOUND");
  }
  const fields = result.rows[0].theme_config?.fields;
  return cardFieldNames(Array.isArray(fields) ? fields.map(String) : []);
}

export interface NewCard {
  eventId: string;
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
  prismConfidence: number | null;
  flagReasons: string[];
}

/**
 * The only place this route writes a card. If the confirm flow proposed on
 * #12 is accepted, this is the call to replace with issuing a draft token.
 */
export async function saveCard(
  card: NewCard,
  db: DocIntakeDeps["dbQuery"]
): Promise<{ cardId: string; status: DocIntakeResponse["status"] }> {
  const status = decideStatus(card.flagReasons);
  const result = await db<{ id: string }>(
    `INSERT INTO cards (event_id, status, language_code, full_name_en, full_name_native, fields, prism_confidence, flag_reasons)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb)
     RETURNING id`,
    [
      card.eventId,
      status,
      card.languageCode,
      card.fullNameEn,
      card.fullNameNative,
      JSON.stringify(card.fields),
      card.prismConfidence,
      JSON.stringify(card.flagReasons),
    ]
  );
  return { cardId: result.rows[0].id, status };
}

async function readDocument(
  upload: DocUpload,
  languageCode: LanguageCode,
  deps: DocIntakeDeps
): Promise<string> {
  if (!upload.bytes) {
    throw new DocIntakeError("Upload is no longer available", 500, "UPLOAD_RELEASED");
  }
  try {
    const extension = upload.mimeType === "application/pdf" ? "pdf" : upload.mimeType.split("/")[1];
    const result = await deps.extractDocument({
      fileBuffer: upload.bytes,
      // A fixed name, so the holder's own file name is not sent on.
      filename: `document.${extension}`,
      mimeType: upload.mimeType,
      // No field names: Document AI only reads the page text. The fields are
      // then picked out twice, by 105B and by the second model, so the two
      // readings that get compared are independent of each other.
      languageCode,
    });
    const fromFields = Object.entries(result.fields)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
    return [result.extractedText, fromFields].filter(Boolean).join("\n").trim();
  } catch (err) {
    throw sarvamFailure(err, "Reading the document", "DOC_AI_FAILED");
  } finally {
    // Sarvam has its copy now (or the call failed). Ours is not needed again.
    releaseUpload(upload);
  }
}

export async function runDocIntake(
  input: DocIntakeInput,
  deps: DocIntakeDeps = defaultDeps
): Promise<DocIntakeResponse> {
  try {
    const fieldNames = await loadEventFields(input.eventId, deps.dbQuery);

    const documentText = await readDocument(input.upload, input.languageCode, deps);
    if (!documentText) {
      throw new DocIntakeError(
        "No text could be read from this document. Try a clearer scan or photo.",
        422,
        "DOCUMENT_UNREADABLE"
      );
    }

    const messages = buildExtractionMessages(documentText, fieldNames);
    let first: DocReading | null;
    try {
      first = parseDocReading(
        await deps.chatComplete({ messages, temperature: 0, maxTokens: 1024 }),
        fieldNames
      );
    } catch (err) {
      throw sarvamFailure(err, "Structuring the document", "STRUCTURE_FAILED");
    }
    if (!first) {
      throw new DocIntakeError(
        "The document fields could not be read. Please try again.",
        502,
        "STRUCTURE_FAILED"
      );
    }

    const spoken = input.spokenDraft;
    const spokenName = cleanName(spoken?.fullNameEn ?? "");
    const spokenForPrism = sanitiseNameForPrism(spokenName);
    const documentName = first.fullNameEn;
    const documentNative = first.fullNameNative;
    const flagReasons: string[] = [...(first.nameNotes ?? [])];

    // The holder's own spelling wins. A differing document only adds a flag.
    let fullNameEn = spokenName || documentName;
    if (!fullNameEn && documentNative) {
      // The document prints the name in native script only.
      try {
        fullNameEn = cleanName(
          await deps.transliterateName({
            input: documentNative,
            sourceLanguageCode: input.languageCode,
            targetLanguageCode: "en-IN",
          })
        );
      } catch {
        fullNameEn = "";
      }
      if (fullNameEn) {
        flagReasons.push(
          `English name "${fullNameEn}" was machine-made from "${documentNative}" on the document, please check the spelling`
        );
      }
    }
    if (!fullNameEn) {
      throw new DocIntakeError(
        "No name could be found in this document.",
        422,
        "NAME_NOT_FOUND"
      );
    }

    const comparesNames = Boolean(spokenForPrism && documentName);
    const nativeInScript = isEntirelyInScript(documentNative, input.languageCode);
    const [prism, second, nativeAsEnglish] = await Promise.allSettled([
      comparesNames
        ? deps.verifyMatchWithPrism({ spokenName: spokenForPrism, documentName })
        : Promise.resolve(null),
      deps.secondOpinionComplete({ messages }),
      // Read the printed native name back into English letters, to check it
      // is the same name as the English one and not someone else's.
      nativeInScript && documentName
        ? deps.transliterateName({
            input: documentNative,
            sourceLanguageCode: input.languageCode,
            targetLanguageCode: "en-IN",
          })
        : Promise.resolve(null),
    ]);

    let prismConfidence: number | null = null;
    // True only when nothing stands between the spoken and the document name.
    let namesAgree = !spokenName;
    if (prism.status === "rejected") {
      flagReasons.push(
        `Name check could not run: spoken "${spokenName}" and document "${documentName}" were not compared`
      );
    } else if (prism.value) {
      prismConfidence = prism.value.probability;
      const reason = prismFlagReason(prism.value, spokenName, documentName);
      if (reason) flagReasons.push(reason);
      else namesAgree = true;
    } else if (spokenName) {
      flagReasons.push(
        `No English-letter name found in the document to compare with spoken "${spokenName}"`
      );
    }

    const merged = mergeFields(first.fields, spoken?.fields ?? {}, fieldNames);

    const secondReading =
      second.status === "fulfilled" ? parseDocReading(second.value, fieldNames) : null;
    const secondReasons = secondReading
      ? compareReadings(first, secondReading, fieldNames)
      : [SECOND_CHECK_FAILED_REASON];

    flagReasons.push(...secondReasons, ...merged.reasons);

    // The native name is never taken from the client unchecked. The check
    // is the spelling printed on the document when that spelling can be
    // trusted, else a machine transliteration of the name we kept. A native
    // name sent by the client is the holder's version, so it is kept, but
    // only an exact match avoids a flag.
    const suppliedNative = spokenName ? cleanName(spoken?.fullNameNative ?? "") : "";
    let printedNative = "";
    if (documentNative && namesAgree) {
      // Trusted only if it is in the card's script and is the same name as
      // the document's English name. With no English name on the document,
      // the English name was made from it above, so the tie already holds.
      let notUsed = "";
      if (!nativeInScript) {
        notUsed = `it is not in ${scriptNameOf(input.languageCode)} script`;
      } else if (documentName) {
        const asEnglish =
          nativeAsEnglish.status === "fulfilled" ? cleanName(nativeAsEnglish.value ?? "") : "";
        if (!asEnglish) {
          notUsed = "it could not be checked against the English name";
        } else if (nameSimilarity(asEnglish, documentName) < PRINTED_NATIVE_MIN_SIMILARITY) {
          notUsed = `it reads as "${asEnglish}", which does not match "${documentName}"`;
        }
      }
      if (notUsed) {
        flagReasons.push(
          `Native name "${documentNative}" is printed on the document but was not used: ${notUsed}`
        );
      } else {
        printedNative = documentNative;
      }
    }
    let reference = printedNative;
    if (!reference) {
      try {
        reference = cleanName(
          await deps.transliterateName({
            input: fullNameEn,
            sourceLanguageCode: "en-IN",
            targetLanguageCode: input.languageCode,
          })
        );
      } catch {
        reference = "";
      }
    }
    const fullNameNative = suppliedNative || reference || fullNameEn;
    if (!reference) {
      flagReasons.push(
        suppliedNative
          ? `Native name "${suppliedNative}" was supplied by the participant and could not be checked`
          : "Native script name could not be generated, English name is shown instead"
      );
    } else if (suppliedNative && suppliedNative.normalize("NFC") !== reference.normalize("NFC")) {
      flagReasons.push(
        printedNative
          ? `Native name "${suppliedNative}" was supplied by the participant and differs from "${reference}" printed on the document`
          : `Native name "${suppliedNative}" was supplied by the participant and differs from the machine transliteration "${reference}". Either one may be wrong, please check the spelling`
      );
    }

    const saved = await saveCard(
      {
        eventId: input.eventId,
        languageCode: input.languageCode,
        fullNameEn,
        fullNameNative,
        fields: merged.fields,
        prismConfidence,
        flagReasons,
      },
      deps.dbQuery
    );

    return {
      cardId: saved.cardId,
      status: saved.status,
      extractedFields: first.fields,
      fullNameEn,
      fullNameNative,
      prismConfidence,
      flagReasons,
    };
  } finally {
    releaseUpload(input.upload);
  }
}
