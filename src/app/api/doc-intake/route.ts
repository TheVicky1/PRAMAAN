import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ALLOWED_DOC_TYPES,
  DOC_INTAKE_RATE_LIMIT,
  DocIntakeError,
  matchesDeclaredType,
  releaseUpload,
  runDocIntake,
  type DocUpload,
  type SpokenDraft,
} from "@/lib/intake/doc-intake";
import {
  MAX_UPLOAD_BYTES,
  checkRateLimit,
  clientIp,
  hasAllowedType,
  isTooLarge,
} from "@/lib/intake/guards";
import {
  SUPPORTED_LANGUAGES,
  type ApiErrorResponse,
  type DocIntakeResponse,
  type LanguageCode,
} from "@/types/pramaan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 60_000;
/** Room for the multipart boundaries and the text parts around the file. */
const FORM_OVERHEAD_BYTES = 64 * 1024;

const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];

const FormSchema = z.object({
  eventId: z.string().uuid(),
  languageCode: z.enum(LANGUAGE_CODES),
});

const SpokenDraftSchema = z.object({
  fullNameEn: z.string().trim().max(120),
  fullNameNative: z.string().trim().max(120).optional().default(""),
  fields: z.record(z.string().max(200)).optional().default({}),
});

function fail(
  status: number,
  error: string,
  code: string,
  headers?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json({ error, code }, { status, headers });
}

type SpokenDraftProblem = "invalid" | "no-english-name";

function parseSpokenDraft(raw: FormDataEntryValue | null): SpokenDraft | null | SpokenDraftProblem {
  if (raw === null || raw === "") return null;
  if (typeof raw !== "string") return "invalid";
  try {
    const parsed = SpokenDraftSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return "invalid";
    // The English name is compared with the document and printed on the
    // card, so a draft must carry one, in Latin letters.
    if (!/\p{Script=Latin}/u.test(parsed.data.fullNameEn)) return "no-english-name";
    return parsed.data;
  } catch {
    return "invalid";
  }
}

export async function POST(
  request: Request
): Promise<NextResponse<DocIntakeResponse | ApiErrorResponse>> {
  const tooLarge = () =>
    fail(413, "Document is too large. The limit is 5 MB.", "FILE_TOO_LARGE");

  // The size must be known before the body is read into memory.
  const rawLength = request.headers.get("content-length")?.trim() ?? "";
  if (!/^\d+$/.test(rawLength)) {
    return fail(411, "Content-Length is required", "LENGTH_REQUIRED");
  }
  if (Number(rawLength) > MAX_UPLOAD_BYTES + FORM_OVERHEAD_BYTES) return tooLarge();

  // Keyed on the caller only. Nothing the client chooses is part of the key.
  const limit = checkRateLimit(`doc-intake:${clientIp(request)}`, DOC_INTAKE_RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.ok) {
    return fail(429, "Too many uploads. Please wait and try again.", "RATE_LIMITED", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Expected multipart form data", "BAD_FORM");
  }

  const file = form.get("document");
  if (!(file instanceof File) || file.size === 0) {
    return fail(400, "A document file is required", "DOCUMENT_REQUIRED");
  }
  if (isTooLarge(file)) return tooLarge();
  if (!hasAllowedType(file, ALLOWED_DOC_TYPES)) {
    return fail(415, "Only PDF, PNG and JPEG documents are accepted", "UNSUPPORTED_TYPE");
  }

  const fields = FormSchema.safeParse({
    eventId: form.get("eventId"),
    languageCode: form.get("languageCode"),
  });
  if (!fields.success) {
    const badLanguage = fields.error.issues.some((i) => i.path[0] === "languageCode");
    return badLanguage
      ? fail(400, "Unsupported languageCode", "BAD_LANGUAGE")
      : fail(400, "Invalid eventId", "BAD_EVENT_ID");
  }

  const spokenDraft = parseSpokenDraft(form.get("spokenDraft"));
  if (spokenDraft === "no-english-name") {
    return fail(
      400,
      "spokenDraft.fullNameEn must be the name written in English letters",
      "BAD_SPOKEN_DRAFT"
    );
  }
  if (spokenDraft === "invalid") {
    return fail(400, "spokenDraft must be JSON with fullNameEn, fullNameNative and fields", "BAD_SPOKEN_DRAFT");
  }

  const upload: DocUpload = {
    bytes: Buffer.from(await file.arrayBuffer()),
    mimeType: file.type.split(";")[0].trim().toLowerCase(),
  };

  try {
    if (!upload.bytes || !matchesDeclaredType(upload.bytes, upload.mimeType)) {
      return fail(415, "The file content does not match its type", "UNSUPPORTED_TYPE");
    }
    const result = await runDocIntake({
      upload,
      eventId: fields.data.eventId,
      languageCode: fields.data.languageCode,
      spokenDraft,
      audioLater: form.get("audioLater") === "1",
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof DocIntakeError) {
      return fail(err.status, err.message, err.code);
    }
    // Only the error class is logged. Messages can carry document text.
    console.error("doc-intake failed", err instanceof Error ? err.name : "UnknownError");
    return fail(500, "Document intake failed", "DOC_INTAKE_FAILED");
  } finally {
    releaseUpload(upload);
  }
}
