import type { LanguageCode } from "@/types/pramaan";
import { SarvamApiError, sarvamFetchJson } from "./client";

export interface ExtractDocumentParams {
  fileBuffer: Buffer;
  filename: string;
  mimeType: string;
  /** Language of the document. Defaults to English. */
  languageCode?: LanguageCode | "en-IN";
  /**
   * Field names to pull out. When given, Document AI runs its extract
   * pipeline with a schema of these names and `fields` is filled. When left
   * out, the page text is read and returned as `extractedText`.
   */
  fieldNames?: string[];
  /** Not sent. Document AI takes no prompt; kept so existing callers compile. */
  prompt?: string;
  /** How long to wait for the job, in ms. Default 45 s. */
  deadlineMs?: number;
  /** Gap between status checks, in ms. Default 1 s. */
  pollIntervalMs?: number;
}

export interface ExtractDocumentResult {
  extractedText: string;
  fields: Record<string, string>;
  /** Job id, status and page counts only. Never the file link Sarvam returns. */
  raw: Record<string, unknown>;
}

interface JobStartResponse {
  job_id?: string;
  status?: string;
}

interface JobStatusResponse {
  status?: string;
}

interface JobBlock {
  text?: string;
  reading_order?: number;
}

interface JobResultsResponse {
  status?: string;
  usage?: Record<string, unknown>;
  result?: Record<string, unknown>;
  documents?: Array<{ pages?: Array<{ blocks?: JobBlock[] }> }>;
}

const JOB_BASE = "/doc-ai/v1/job";
const DONE = new Set(["completed", "partially_completed"]);
// Anything that is neither done nor one of these is treated as a failure, so
// an unexpected status ends the wait at once and is not polled to the deadline.
const IN_PROGRESS = new Set(["pending", "running", "processing", "queued"]);
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const JOB_ID = /^[A-Za-z0-9-]{8,64}$/;

function positive(value: number | undefined, fallback: number, floor = 1): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.max(floor, value)
    : fallback;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function textFromBlocks(data: JobResultsResponse): string {
  const lines: string[] = [];
  for (const doc of data.documents ?? []) {
    for (const page of doc.pages ?? []) {
      const blocks = [...(page.blocks ?? [])].sort(
        (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)
      );
      for (const block of blocks) {
        const text = block.text?.trim();
        if (text) lines.push(text);
      }
    }
  }
  return lines.join("\n");
}

/**
 * Reads an admission letter, form or certificate with Sarvam Document AI.
 * The API is job based: start a job, poll its status, then fetch the results.
 * Sarvam keeps job data for 8 days on its side.
 * Callers must delete any temporary source file in a `try/finally` block.
 */
export async function extractDocument(
  params: ExtractDocumentParams
): Promise<ExtractDocumentResult> {
  const fieldNames = (params.fieldNames ?? []).map((f) => f.trim()).filter(Boolean);
  const useSchema = fieldNames.length > 0;
  const startEndpoint = `${JOB_BASE}/${useSchema ? "extract" : "parse"}`;

  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.fileBuffer)], {
    type: params.mimeType,
  });
  form.append("file", blob, params.filename);
  form.append("language", params.languageCode ?? "en-IN");
  if (useSchema) {
    form.append("output_format", "json");
    form.append(
      "schema",
      JSON.stringify({
        type: "object",
        properties: Object.fromEntries(fieldNames.map((f) => [f, { type: "string" }])),
      })
    );
  } else {
    form.append("output_format", "md");
  }

  // Starting a job is not retried: a retry after a slow success would start
  // and bill a second job.
  const started = await sarvamFetchJson<JobStartResponse>(
    startEndpoint,
    { method: "POST", body: form },
    { retries: 0, timeoutMs: 30_000 }
  );
  const jobId = started?.job_id;
  // The id goes into the next URLs, so it must look like an id.
  if (typeof jobId !== "string" || !JOB_ID.test(jobId)) {
    throw new SarvamApiError("Document AI did not return a job id.", 502, startEndpoint);
  }

  const statusEndpoint = `${JOB_BASE}/status`;
  const deadline = Date.now() + positive(params.deadlineMs, 45_000);
  const interval = positive(params.pollIntervalMs, 1_000);
  // Each follow-up call gets only the time that is left, and is not retried
  // by the client, so the whole wait stays inside the deadline.
  const remaining = () => ({
    retries: 0,
    timeoutMs: Math.max(1, Math.min(20_000, deadline - Date.now())),
  });
  const timedOut = () => new SarvamApiError("Document AI job timed out.", 504, statusEndpoint);

  let status = String(started.status ?? "pending").toLowerCase();
  while (!DONE.has(status)) {
    if (!IN_PROGRESS.has(status)) {
      throw new SarvamApiError("Document AI job did not complete.", 502, statusEndpoint);
    }
    if (Date.now() >= deadline) {
      throw timedOut();
    }
    await sleep(Math.min(interval, Math.max(1, deadline - Date.now())));
    try {
      const polled = await sarvamFetchJson<JobStatusResponse>(
        `${JOB_BASE}/${jobId}/status`,
        { method: "GET" },
        remaining()
      );
      status = String(polled?.status ?? "pending").toLowerCase();
    } catch (error) {
      // The job is already started and billed. One failed status check should
      // not throw it away, so keep polling until the deadline.
      const retryable = error instanceof SarvamApiError && RETRYABLE.has(error.status);
      if (!retryable) throw error;
    }
  }

  if (Date.now() >= deadline) {
    throw timedOut();
  }
  const data = await sarvamFetchJson<JobResultsResponse>(
    `${JOB_BASE}/${jobId}/results`,
    { method: "GET" },
    remaining()
  );

  const fields: Record<string, string> = {};
  if (data?.result && typeof data.result === "object") {
    for (const [k, v] of Object.entries(data.result)) {
      if (v !== null && v !== undefined && typeof v !== "object") {
        const text = String(v).trim();
        if (text) fields[k] = text;
      }
    }
  }

  const extractedText = useSchema
    ? Object.entries(fields)
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n")
    : textFromBlocks(data ?? {});

  return {
    extractedText,
    fields,
    raw: { jobId, status, usage: data?.usage ?? {} },
  };
}
