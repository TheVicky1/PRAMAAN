import type { HelpdeskStatus } from "@/lib/helpdesk/status";
import { LANGUAGE_BY_CODE } from "@/types/pramaan";

export type CallState = "idle" | "connecting" | "listening" | "speaking";
export type StatusReply = HelpdeskStatus & { voiceEnabled: boolean };

/** Calls are charged per minute, so the page ends them after three minutes. */
export const MAX_CALL_MS = 3 * 60_000;
const CONNECT_TIMEOUT_MS = 15_000;

export async function fetchStatus(cardId: string): Promise<StatusReply> {
  const response = await fetch(`/api/voice-agent/status?cardId=${encodeURIComponent(cardId)}`);
  if (!response.ok) throw new Error(`status_${response.status}`);
  return (await response.json()) as StatusReply;
}

/** Asks for the microphone first, so a refusal does not start a paid call. */
export async function askForMic(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}

interface Speaker {
  output(audio: Uint8Array, sampleRate?: number): Promise<void>;
  interrupt(): void;
}

/** The longest goodbye we wait for. */
const MAX_GOODBYE_MS = 8_000;
/** Sound reaches the speaker in small pieces. This much quiet means it is over. */
const QUIET_MS = 300;

/**
 * The agent hangs up as soon as it has sent its goodbye, not when the person
 * has heard it. This follows what the speaker is playing, so the page can wait.
 */
export function followSpeaker(speaker: Speaker): { finished: () => Promise<void>; skip: () => void } {
  const { output, interrupt } = speaker;
  let playsUntil = 0;
  let skipped = false;

  speaker.output = (audio, sampleRate = 16000) => {
    // 16-bit sound: two bytes for each sample.
    playsUntil = Math.max(playsUntil, Date.now()) + (audio.byteLength / 2 / sampleRate) * 1000;
    return output.call(speaker, audio, sampleRate);
  };
  speaker.interrupt = () => {
    playsUntil = 0;
    interrupt.call(speaker);
  };
  return {
    skip: () => {
      skipped = true;
    },
    finished: async () => {
      const giveUpAt = Date.now() + MAX_GOODBYE_MS;
      while (!skipped && Date.now() < Math.min(playsUntil + QUIET_MS, giveUpAt)) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    },
  };
}

/** Starts a call and returns a function that ends it. Throws if it cannot connect. */
export async function startCall(
  status: StatusReply,
  onState: (state: CallState) => void
): Promise<() => Promise<void>> {
  // Loaded on demand: most visitors never press the talk button.
  const { ConversationAgent, BrowserAudioInterface, InteractionType } = await import(
    "@/vendor/sarvam-voice-agents"
  );

  // The SDK's own waitForConnect() says yes while it is still connecting, so
  // we wait for the state change instead.
  let connected = () => {};
  let failed: (reason: Error) => void = () => {};
  const connection = new Promise<void>((resolve, reject) => {
    connected = resolve;
    failed = reject;
  });
  connection.catch(() => undefined);

  const speaker = new BrowserAudioInterface(16000);
  const speech = followSpeaker(speaker);

  let ended = false;
  const agent = new ConversationAgent({
    // The real key and agent IDs stay on the server. It ignores these values.
    apiKey: "set-by-server",
    baseUrl: `${window.location.origin}/api/voice-agent/session/`,
    customHeaders: { "x-card-id": status.cardId },
    platform: "browser",
    config: {
      org_id: "pramaan",
      workspace_id: "pramaan",
      app_id: "helpdesk",
      user_identifier: status.cardId,
      user_identifier_type: "custom",
      interaction_type: InteractionType.CALL,
      input_sample_rate: 16000,
      output_sample_rate: 16000,
      initial_language_name: LANGUAGE_BY_CODE[status.languageCode].englishName,
      agent_variables: {
        event_name: status.eventName,
        approval_answer: status.approvalAnswer,
        pickup_answer: status.pickupAnswer,
      },
    },
    audioInterface: speaker,
    stateCallback: (state) => {
      if (state === "error") failed(new Error("connection_error"));
      if (ended || (state !== "connected" && state !== "listening" && state !== "speaking")) return;
      connected();
      onState(state === "speaking" ? "speaking" : "listening");
    },
  });

  const callTimer = setTimeout(() => void stop(), MAX_CALL_MS);
  const connectTimer = setTimeout(() => failed(new Error("connect_timeout")), CONNECT_TIMEOUT_MS);
  async function stop(): Promise<void> {
    if (ended) return;
    ended = true;
    speech.skip();
    clearTimeout(callTimer);
    clearTimeout(connectTimer);
    failed(new Error("ended"));
    await agent.stop().catch(() => undefined);
    onState("idle");
  }

  try {
    await agent.start();
    // The agent hung up. Let the person hear the end of its goodbye.
    void agent.waitForDisconnect().then(speech.finished).then(stop, stop);
    await connection;
    clearTimeout(connectTimer);
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
