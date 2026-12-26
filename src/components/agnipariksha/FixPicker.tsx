"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ClipButton } from "./ClipButton";
import { callJudge, messageOf } from "./judge-api";

interface Suggestion {
  respelling: string;
  audioBase64: string;
  offer: string;
}

/** Other ways to say a rejected name. The owner picks one by ear. */
export function FixPicker({
  token,
  resultId,
  lang,
  onAccepted,
  onSkip,
}: {
  token: string;
  resultId: string;
  lang: string;
  onAccepted: (respelling: string) => void;
  onSkip: () => void;
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [heard, setHeard] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tried = useRef<string[]>([]);
  const started = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    // Every new clip has to be played, even for a spelling heard before.
    setHeard(new Set());
    try {
      const data = await callJudge<{ suggestions: Suggestion[] }>(token, "respell", {
        json: { resultId, tried: tried.current.slice(-15) },
      });
      tried.current.push(...data.suggestions.map((s) => s.respelling));
      setSuggestions(data.suggestions);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, [token, resultId]);

  useEffect(() => {
    // Each load costs credits, so it must not run twice.
    if (started.current) return;
    started.current = true;
    void load();
  }, [load]);

  async function accept(choice: Suggestion) {
    setSaving(true);
    setError(null);
    try {
      await callJudge(token, "respell/accept", {
        json: { resultId, respelling: choice.respelling, offer: choice.offer },
      });
      onAccepted(choice.respelling);
    } catch (e) {
      setError(messageOf(e));
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 border-t-2 border-[#d9deea] pt-6" aria-live="polite">
      <h2 className="text-xl font-bold">Which one sounds right?</h2>
      {loading && <p className="mt-3 text-lg">Making other ways to say it…</p>}
      <ul className="mt-4 space-y-3">
        {suggestions.map((s) => (
          <li
            key={s.respelling}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#d9deea] bg-white p-4"
          >
            <span lang={lang} className="w-full text-xl">
              {s.respelling}
            </span>
            <ClipButton
              label="Listen"
              src={`data:audio/wav;base64,${s.audioBase64}`}
              onHeard={() => setHeard((now) => new Set(now).add(s.respelling))}
            />
            <button
              type="button"
              disabled={saving || !heard.has(s.respelling)}
              onClick={() => accept(s)}
              className="min-h-12 rounded-full border-2 border-[#0b6f67] px-5 font-semibold text-[#0b6f67] hover:bg-[#0b6f67] hover:text-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#2f44e0] disabled:border-[#d9deea] disabled:bg-transparent disabled:text-[#55506f]"
            >
              This one is right
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-4 font-medium text-[#b93a20]">
          {error}
        </p>
      )}
      {!loading && (
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-lg font-semibold underline underline-offset-4">
          <button type="button" className="min-h-12" onClick={load} disabled={saving}>
            {suggestions.length > 0 ? "None of these, try others" : "Try again"}
          </button>
          <button type="button" className="min-h-12" onClick={onSkip} disabled={saving}>
            Skip this name
          </button>
        </div>
      )}
    </section>
  );
}
