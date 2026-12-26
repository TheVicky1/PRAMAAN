// Starts a voice call without showing our API key to the browser. The Sarvam
// web SDK asks this server for a short-lived call link, and the server adds
// the key. See "Embed an agent on your website" in the Sarvam dashboard.

const RUNTIME_URL = "https://apps.sarvam.ai/api/app-runtime/";
const TIMEOUT_MS = 10_000;

interface VoiceAgentConfig {
  apiKey: string;
  orgId: string;
  workspaceId: string;
  appId: string;
}

/** Null until all four values are set. The talk button stays hidden then. */
export function voiceAgentConfig(): VoiceAgentConfig | null {
  const apiKey = process.env.VOICE_AGENT_API_KEY?.trim();
  const orgId = process.env.VOICE_AGENT_ORG_ID?.trim();
  const workspaceId = process.env.VOICE_AGENT_WORKSPACE_ID?.trim();
  const appId = process.env.VOICE_AGENT_APP_ID?.trim();
  if (!apiKey || !orgId || !workspaceId || !appId) return null;
  return { apiKey, orgId, workspaceId, appId };
}

export interface CallLink {
  url: string;
  reference_id: string;
}

/** Asks Sarvam for a one-time call link. Throws when Sarvam does not give one. */
export async function createCallLink(config: VoiceAgentConfig): Promise<CallLink> {
  const [org, workspace, app] = [config.orgId, config.workspaceId, config.appId].map(
    encodeURIComponent
  );
  const response = await fetch(
    `${RUNTIME_URL}orgs/${org}/workspaces/${workspace}/apps/${app}/url?interaction_type=call`,
    {
      headers: { "X-API-Key": config.apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );
  if (!response.ok) throw new Error(`voice_agent_${response.status}`);
  const body = (await response.json()) as Partial<CallLink> | null;
  if (
    typeof body?.url !== "string" ||
    !body.url.startsWith("wss://") ||
    typeof body.reference_id !== "string"
  ) {
    throw new Error("voice_agent_bad_reply");
  }
  return { url: body.url, reference_id: body.reference_id };
}
