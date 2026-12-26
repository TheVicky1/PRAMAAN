import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedOrganiser } from "@/lib/auth/session";
import {
  MCP_PROTOCOL_VERSION,
  MCP_TOOLS,
  McpToolError,
  executeMcpTool,
} from "@/lib/mcp/server";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const dynamic = "force-dynamic";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  httpStatus = 200
): NextResponse {
  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id,
      error: { code, message },
    },
    { status: httpStatus }
  );
}

function verifyMcpApiKey(request: Request): boolean {
  const expected = process.env.MCP_API_KEY?.trim();
  if (!expected) {
    return false;
  }

  const authHeader = request.headers.get("authorization");
  const bearerMatch = authHeader?.match(/^Bearer\s+(.+)$/i);
  const bearer = bearerMatch ? bearerMatch[1].trim() : null;
  const provided = bearer ?? request.headers.get("x-mcp-key")?.trim() ?? "";

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    name: "pramaan-cowork-mcp",
    protocolVersion: MCP_PROTOCOL_VERSION,
    transport: "http-jsonrpc",
    tools: MCP_TOOLS.map((t) => t.name),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  let payload: JsonRpcRequest;
  try {
    payload = (await request.json()) as JsonRpcRequest;
  } catch {
    return jsonRpcError(null, -32700, "Parse error: invalid JSON", 400);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC 2.0 request", 400);
  }

  const rpcId = payload.id ?? null;
  if (payload.jsonrpc !== "2.0" || typeof payload.method !== "string") {
    return jsonRpcError(rpcId, -32600, "Invalid JSON-RPC 2.0 request", 400);
  }

  const session = await getAuthenticatedOrganiser();
  const hasApiKey = verifyMcpApiKey(request);
  if (!session && !hasApiKey) {
    return jsonRpcError(rpcId, -32001, "Unauthorized MCP client", 401);
  }

  switch (payload.method) {
    case "initialize":
      return NextResponse.json({
        jsonrpc: "2.0",
        id: rpcId,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: {
            name: "pramaan-cowork-mcp",
            version: "0.1.0",
          },
          capabilities: {
            tools: {},
          },
        },
      });

    case "tools/list":
      return NextResponse.json({
        jsonrpc: "2.0",
        id: rpcId,
        result: {
          tools: MCP_TOOLS,
        },
      });

    case "tools/call": {
      const organiserId =
        session?.organiserId ?? request.headers.get("x-organiser-id")?.trim() ?? "";

      if (!isValidUuid(organiserId)) {
        return jsonRpcError(
          rpcId,
          -32602,
          "Valid x-organiser-id header or organiser session is required for tools/call",
          400
        );
      }

      const toolName = payload.params?.name;
      if (typeof toolName !== "string") {
        return jsonRpcError(rpcId, -32602, "Missing tool name in params", 400);
      }

      try {
        const result = await executeMcpTool(
          toolName,
          payload.params?.arguments,
          organiserId
        );
        return NextResponse.json({
          jsonrpc: "2.0",
          id: rpcId,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(result),
              },
            ],
          },
        });
      } catch (err) {
        if (err instanceof McpToolError) {
          return jsonRpcError(rpcId, err.code, err.message);
        }
        return jsonRpcError(
          rpcId,
          -32603,
          err instanceof Error ? err.message : "Internal MCP tool error",
          500
        );
      }
    }

    default:
      return jsonRpcError(rpcId, -32601, `Method not found: ${payload.method}`);
  }
}
