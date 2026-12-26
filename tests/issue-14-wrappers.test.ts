import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dictateClip, toDictateLanguageCode } from "@/lib/sarvam/dictate";
import {
  SarvamVoiceError,
  createVoice,
  deleteVoice,
  speakWithClonedVoice,
} from "@/lib/sarvam/voices";

const clip = new Blob([new Uint8Array(64)], { type: "audio/wav" });

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function lastCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init, form: init.body as FormData, headers: new Headers(init.headers) };
}

describe("Issue 14 Sarvam wrappers", () => {
  const originalKey = process.env.SARVAM_API_KEY;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-sarvam-key";
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = originalKey;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("dictateClip", () => {
    it("posts multipart to /v2/dictate and returns raw transcript and cleaned text", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({
          transcript: "add two mentors dnyaneshwar patil and thenmozhi",
          text: "Add two mentors: Gyaneshwar Patil and Thenmozhi.",
          language_code: "en-IN",
          corrections: [],
          degraded: null,
        })
      );

      const result = await dictateClip({ audio: clip, languageCode: "hi-IN" });

      const { url, init, form, headers } = lastCall(fetchMock);
      expect(url).toBe("https://api.sarvam.ai/v2/dictate");
      expect(init.method).toBe("POST");
      expect(headers.get("api-subscription-key")).toBe("test-sarvam-key");
      expect(headers.has("content-type")).toBe(false);
      expect(form.get("file")).toBeInstanceOf(Blob);
      expect(form.get("language_code")).toBe("hi-IN");
      expect(JSON.parse(form.get("style") as string)).toEqual({ preset: "light" });
      expect(result.transcript).toBe("add two mentors dnyaneshwar patil and thenmozhi");
      expect(result.text).toBe("Add two mentors: Gyaneshwar Patil and Thenmozhi.");
    });

    it("maps Odia od-IN to or-IN and leaves other codes alone", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ transcript: "x", text: "x" }));
      await dictateClip({ audio: clip, languageCode: "od-IN" });
      expect(lastCall(fetchMock).form.get("language_code")).toBe("or-IN");
      expect(toDictateLanguageCode("ta-IN")).toBe("ta-IN");
      expect(toDictateLanguageCode("auto")).toBe("auto");
    });

    it("falls back to the raw transcript when text is missing", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ transcript: " raw words ", degraded: "llm_timeout" }));
      const result = await dictateClip({ audio: clip, languageCode: "auto" });
      expect(result.text).toBe("raw words");
      expect(result.degraded).toBe("llm_timeout");
    });

    it("surfaces a 400 (clip over 30 s) without retrying", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ error: { code: "invalid_request_error", message: "clip over 30 s" } }, 400)
      );
      await expect(dictateClip({ audio: clip, languageCode: "hi-IN" })).rejects.toMatchObject({
        status: 400,
        endpoint: "/v2/dictate",
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("voices", () => {
    it("createVoice posts file, name and language and returns the voice id", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          { status: "success", data: { voice_id: "svc-abc", reference_text: "namaste" } },
          201
        )
      );

      const result = await createVoice({ sample: clip, name: "pramaan-card-1", language: "mr-IN" });

      const { url, init, form } = lastCall(fetchMock);
      expect(url).toBe("https://api.sarvam.ai/voices/create");
      expect(init.method).toBe("POST");
      expect(form.get("file")).toBeInstanceOf(Blob);
      expect(form.get("name")).toBe("pramaan-card-1");
      expect(form.get("language")).toBe("mr-IN");
      expect(result).toEqual({ voiceId: "svc-abc", referenceText: "namaste" });
    });

    it("createVoice maps 422 VALIDATION_FAILED with its message and reasons", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Reference audio failed quality checks.",
              failure_reasons: ["Clip is shorter than 5 seconds."],
              failed_checks: ["duration"],
            },
          },
          422
        )
      );

      const error = await createVoice({ sample: clip, name: "n", language: "hi-IN" }).catch((e) => e);
      expect(error).toBeInstanceOf(SarvamVoiceError);
      expect(error.status).toBe(422);
      expect(error.code).toBe("VALIDATION_FAILED");
      expect(error.apiMessage).toBe("Reference audio failed quality checks.");
      expect(error.failureReasons).toEqual(["Clip is shorter than 5 seconds."]);
    });

    it("createVoice maps 403 TIER_LIMIT_REACHED and never retries a 5xx", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ error: { code: "TIER_LIMIT_REACHED", message: "50 voices" } }, 403)
      );
      const tier = await createVoice({ sample: clip, name: "n", language: "hi-IN" }).catch((e) => e);
      expect(tier).toMatchObject({ status: 403, code: "TIER_LIMIT_REACHED" });

      fetchMock.mockClear();
      fetchMock.mockResolvedValue(jsonResponse({ error: { code: "internal_server_error" } }, 503));
      await expect(createVoice({ sample: clip, name: "n", language: "hi-IN" })).rejects.toMatchObject({
        status: 503,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("createVoice reads the code from a cut-off error body and rejects a missing voice_id", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response('{"error":{"code":"VALIDATION_FAILED","message":"Too noisy","failure_reas', {
          status: 422,
        })
      );
      const cut = await createVoice({ sample: clip, name: "n", language: "hi-IN" }).catch((e) => e);
      expect(cut).toMatchObject({ code: "VALIDATION_FAILED", apiMessage: "Too noisy" });

      fetchMock.mockResolvedValueOnce(jsonResponse({ status: "success", data: {} }, 201));
      await expect(createVoice({ sample: clip, name: "n", language: "hi-IN" })).rejects.toMatchObject({
        status: 502,
      });
    });

    it("speakWithClonedVoice passes voice_id, text and language_code", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ audio_b64: "UklGRg==", request_id: "r1", audio_duration: 1.2 })
      );

      const result = await speakWithClonedVoice({
        voiceId: "svc-abc",
        text: "ज्ञानेश्वर पाटील",
        languageCode: "mr-IN",
      });

      const { url, form } = lastCall(fetchMock);
      expect(url).toBe("https://api.sarvam.ai/voices/clone");
      expect(form.get("voice_id")).toBe("svc-abc");
      expect(form.get("text")).toBe("ज्ञानेश्वर पाटील");
      expect(form.get("language_code")).toBe("mr-IN");
      expect(form.has("ref_audio")).toBe(false);
      expect(result).toEqual({ audioBase64: "UklGRg==", durationSeconds: 1.2 });
    });

    it("speakWithClonedVoice refuses empty or over-long text before any call", async () => {
      await expect(speakWithClonedVoice({ voiceId: "svc-abc", text: "  " })).rejects.toMatchObject({
        status: 400,
      });
      await expect(
        speakWithClonedVoice({ voiceId: "svc-abc", text: "a".repeat(1001) })
      ).rejects.toMatchObject({ status: 400 });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("deleteVoice is done on a 204 with no body, in one call", async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
      await expect(deleteVoice("svc-abc")).resolves.toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(lastCall(fetchMock).init.method).toBe("DELETE");
    });

    it("empty success bodies do not crash the other wrappers", async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
      await expect(dictateClip({ audio: clip, languageCode: "hi-IN" })).resolves.toMatchObject({
        transcript: "",
        text: "",
      });
      await expect(createVoice({ sample: clip, name: "n", language: "hi-IN" })).rejects.toMatchObject({
        status: 502,
      });
      await expect(speakWithClonedVoice({ voiceId: "svc-abc", text: "hi" })).rejects.toMatchObject({
        status: 502,
      });
    });

    it("deleteVoice sends DELETE to the voice path and treats 404 as done", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ status: "success" }));
      await deleteVoice("svc-abc");
      const { url, init } = lastCall(fetchMock);
      expect(url).toBe("https://api.sarvam.ai/voices/delete/svc-abc");
      expect(init.method).toBe("DELETE");

      fetchMock.mockResolvedValueOnce(jsonResponse({ error: { code: "NOT_FOUND" } }, 404));
      await expect(deleteVoice("svc-gone")).resolves.toBeUndefined();

      fetchMock.mockResolvedValueOnce(jsonResponse({ error: { code: "invalid_api_key_error" } }, 401));
      await expect(deleteVoice("svc-abc")).rejects.toMatchObject({ status: 401 });
    });
  });
});
