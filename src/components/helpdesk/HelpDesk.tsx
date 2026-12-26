"use client";

import { Mic, PhoneOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askForMic, fetchStatus, startCall, type CallState, type StatusReply } from "./call";

const STATE_TEXT: Record<CallState, string> = {
  idle: "",
  connecting: "Connecting…",
  listening: "Listening. Ask your question.",
  speaking: "Speaking…",
};

/**
 * Help desk for one card. It always shows the answers as text. The talk button
 * appears only when the voice agent is set up on the server.
 */
export function HelpDesk({ cardId }: { cardId: string }) {
  const [status, setStatus] = useState<StatusReply | null>(null);
  const [call, setCall] = useState<CallState>("idle");
  const [problem, setProblem] = useState("");
  const stopRef = useRef<(() => Promise<void>) | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    let current = true;
    setStatus(null);
    fetchStatus(cardId)
      .then((next) => current && setStatus(next))
      .catch(() => undefined);
    return () => {
      current = false;
      alive.current = false;
      void stopRef.current?.();
      stopRef.current = null;
    };
  }, [cardId]);

  // Without a status there is nothing to say, so the page stays as it was.
  if (!status) return null;

  async function talk(): Promise<void> {
    setProblem("");
    setCall("connecting");
    if (!(await askForMic())) {
      if (!alive.current) return;
      setCall("idle");
      setProblem("The microphone is off. Allow it in your browser, or read the answers above.");
      return;
    }
    try {
      // The card may have been approved since the page opened.
      const fresh = await fetchStatus(cardId);
      if (!alive.current) return;
      setStatus(fresh);
      const stop = await startCall(fresh, (state) => alive.current && setCall(state));
      if (alive.current) stopRef.current = stop;
      else await stop();
    } catch {
      if (!alive.current) return;
      setCall("idle");
      setProblem("The call did not connect. Please read the answers above, or try again.");
    }
  }

  const talking = call === "listening" || call === "speaking";

  return (
    <section
      aria-labelledby="helpdesk-title"
      className="w-full max-w-md rounded-2xl border-2 border-ink bg-white p-5 text-ink"
    >
      <h2 id="helpdesk-title" className="text-xl font-bold">
        Help desk
      </h2>
      <dl className="mt-3 space-y-3">
        <div>
          <dt className="text-sm text-ink-soft">Is my card approved?</dt>
          <dd className="font-semibold">{status.approvalAnswer}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Where do I collect my badge?</dt>
          <dd className="font-semibold">{status.pickupAnswer}</dd>
        </div>
      </dl>

      {status.voiceEnabled && (
        <button
          type="button"
          onClick={() => (talking ? void stopRef.current?.() : void talk())}
          disabled={call === "connecting"}
          className={`mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 font-semibold text-white disabled:opacity-60 ${
            talking ? "bg-geru" : "bg-ink"
          }`}
        >
          {talking ? <PhoneOff aria-hidden size={20} /> : <Mic aria-hidden size={20} />}
          {talking ? "End call" : call === "connecting" ? "Connecting…" : "Ask by voice"}
        </button>
      )}
      <p aria-live="polite" className="mt-2 text-sm text-ink-soft empty:hidden">
        {problem || (talking ? STATE_TEXT[call] : "")}
      </p>
    </section>
  );
}
