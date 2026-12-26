import { NextResponse } from "next/server";
import { verifyJudgeToken } from "@/lib/agnipariksha/judge-link";
import { loadLetter, readLetter } from "@/lib/agnipariksha/read";
import { MAX_UPLOAD_BYTES, checkRateLimit, isTooLarge } from "@/lib/intake/guards";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/** Room for the multipart wrapper around a photo of the maximum size. */
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 16 * 1024;

function fail(status: number, error: string, code: string, extra: object = {}): NextResponse {
  return NextResponse.json({ error, code, ...extra }, { status });
}

/** Goes by the first bytes, since the browser's type is only a claim. */
function imageType(buffer: Buffer): "image/png" | "image/jpeg" | null {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "image/jpeg" : null;
}

/** Read step: the volunteer's photo of their printed letter. */
export async function POST(request: Request): Promise<NextResponse> {
  const volunteerId = verifyJudgeToken(request.headers.get("x-judge-token"));
  if (!volunteerId) return fail(401, "This link is not valid.", "INVALID_LINK");

  const limited = checkRateLimit(`agni-read:${volunteerId}`, 5, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many tries. Please wait a minute.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }

  // Checked before the body is read into memory.
  const rawLength = request.headers.get("content-length")?.trim() ?? "";
  if (!/^\d+$/.test(rawLength) || Number(rawLength) <= 0) {
    return fail(411, "Content-Length is required.", "LENGTH_REQUIRED");
  }
  if (Number(rawLength) > MAX_BODY_BYTES) return fail(413, "The photo is over 5 MB.", "FILE_TOO_LARGE");

  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return fail(400, "Add a photo of the letter.", "PHOTO_REQUIRED");
  if (isTooLarge(file)) return fail(413, "The photo is over 5 MB.", "FILE_TOO_LARGE");

  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const mimeType = imageType(buffer);
    if (!mimeType) return fail(415, "Use a JPEG or PNG photo.", "UNSUPPORTED_TYPE");

    const letter = await loadLetter(volunteerId);
    if (!letter) return fail(404, "No names found for this link.", "NOT_FOUND");
    if (letter.fields.every((f) => f.done)) {
      return fail(409, "This letter was already checked.", "ALREADY_DONE");
    }

    const outcome = await readLetter(letter, { buffer, mimeType }, form?.get("acceptMissing") === "true");
    if (outcome.status === "unreadable") {
      return fail(422, "Some names could not be read. Take the photo again.", "UNREADABLE", {
        missing: outcome.missing,
      });
    }
    return NextResponse.json(outcome);
  } catch (error) {
    console.error("Agnipariksha read failed:", error instanceof Error ? error.message : "unknown");
    return fail(502, "The letter could not be checked. Please try again.", "READ_FAILED");
  } finally {
    buffer.fill(0);
  }
}
