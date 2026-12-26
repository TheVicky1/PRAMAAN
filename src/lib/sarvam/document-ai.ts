import { sarvamFetchJson } from "./client";

export interface ExtractDocumentParams {
  fileBuffer: Buffer;
  filename: string;
  mimeType: string;
  prompt?: string;
}

export interface ExtractDocumentResult {
  extractedText: string;
  fields: Record<string, string>;
  raw: Record<string, unknown>;
}

interface DocumentAiResponse {
  text?: string;
  extracted_text?: string;
  fields?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Extracts text and fields from an admission letter, form, or certificate
 * using Sarvam Document AI (`/doc-ai/v1`).
 * Callers must delete any temporary source file in a `try/finally` block.
 */
export async function extractDocument(
  params: ExtractDocumentParams
): Promise<ExtractDocumentResult> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.fileBuffer)], {
    type: params.mimeType,
  });
  form.append("file", blob, params.filename);
  if (params.prompt) {
    form.append("prompt", params.prompt);
  }

  const data = await sarvamFetchJson<DocumentAiResponse>("/doc-ai/v1/extract", {
    method: "POST",
    body: form,
  });

  const normalizedFields: Record<string, string> = {};
  if (data.fields && typeof data.fields === "object") {
    for (const [k, v] of Object.entries(data.fields)) {
      if (v !== null && v !== undefined) {
        normalizedFields[k] = String(v).trim();
      }
    }
  }

  return {
    extractedText: (data.extracted_text ?? data.text ?? "").trim(),
    fields: normalizedFields,
    raw: data,
  };
}
