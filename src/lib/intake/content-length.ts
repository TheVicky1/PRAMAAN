// Upload size check that runs before the body is read. It needs a declared
// Content-Length, so a request without one is refused with 411.

/** One megabyte of slack for multipart framing and the text fields. */
const FRAMING_SLACK_BYTES = 1024 * 1024;

/**
 * Returns null when the declared body size is acceptable, otherwise the HTTP
 * status to answer with: 411 when Content-Length is missing or not a whole
 * number, 413 when it is over `maxBytes` plus framing slack.
 */
export function contentLengthProblem(
  request: Request,
  maxBytes: number
): 411 | 413 | null {
  const header = request.headers.get("content-length")?.trim() ?? "";
  if (!/^\d+$/.test(header)) return 411;
  return Number(header) > maxBytes + FRAMING_SLACK_BYTES ? 413 : null;
}
