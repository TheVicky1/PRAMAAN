// Only the parts of @sarvam/voice-agents-sdk 0.0.42 that we use.

export const InteractionType: { readonly CALL: "call" };

export type AgentState = "idle" | "connecting" | "connected" | "listening" | "speaking" | "error";

export class BrowserAudioInterface {
  constructor(sampleRate?: number);
  output(audio: Uint8Array, sampleRate?: number): Promise<void>;
  interrupt(): void;
}

export class ConversationAgent {
  constructor(options: {
    apiKey: string;
    baseUrl?: string;
    customHeaders?: Record<string, string>;
    platform?: "browser";
    audioInterface: BrowserAudioInterface;
    stateCallback?: (state: AgentState) => void;
    config: {
      org_id: string;
      workspace_id: string;
      app_id: string;
      user_identifier: string;
      user_identifier_type: "custom";
      interaction_type: "call";
      input_sample_rate: 8000 | 16000;
      output_sample_rate: 16000 | 22050;
      initial_language_name?: string;
      agent_variables?: Record<string, string>;
    };
  });
  start(): Promise<void>;
  stop(): Promise<void>;
  waitForDisconnect(): Promise<void>;
}
