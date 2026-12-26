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
    audioInterface: new BrowserAudioInterface(16000),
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
    clearTimeout(callTimer);
    clearTimeout(connectTimer);
    failed(new Error("ended"));
    await agent.stop().catch(() => undefined);
    onState("idle");
  }

  try {
    await agent.start();
    void agent.waitForDisconnect().then(stop, stop);
    await connection;
    clearTimeout(connectTimer);
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
