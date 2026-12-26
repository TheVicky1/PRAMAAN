import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { isValidUuid } from "@/lib/safety/gov-id-guard";

export const MCP_PROTOCOL_VERSION = "2024-11-05";

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "list_pending_cards",
    description:
      "List pending or flagged participant ID cards for an organiser's event(s).",
    inputSchema: {
      type: "object",
      properties: {
        eventId: {
          type: "string",
          description: "Optional event UUID to filter by.",
        },
        status: {
          type: "string",
          enum: ["pending", "flagged"],
          description: "Filter by card status (defaults to pending & flagged).",
        },
      },
    },
  },
  {
    name: "approve_card",
    description: "Approve a pending or flagged participant ID card (sets status to valid).",
    inputSchema: {
      type: "object",
      properties: {
        cardId: {
          type: "string",
          description: "UUID of the card to approve.",
        },
      },
      required: ["cardId"],
    },
  },
  {
    name: "revoke_card",
    description: "Revoke an issued participant ID card (sets status to revoked).",
    inputSchema: {
      type: "object",
      properties: {
        cardId: {
          type: "string",
          description: "UUID of the card to revoke.",
        },
      },
      required: ["cardId"],
    },
  },
  {
    name: "get_event_stats",
    description:
      "Get card status counts (pending, flagged, valid, revoked, expired) for an event.",
    inputSchema: {
      type: "object",
      properties: {
        eventId: {
          type: "string",
          description: "UUID of the event.",
        },
      },
      required: ["eventId"],
    },
  },
];

const ListPendingSchema = z.object({
  eventId: z.string().optional(),
  status: z.enum(["pending", "flagged"]).optional(),
});

const CardIdSchema = z.object({
  cardId: z.string(),
});

const EventIdSchema = z.object({
  eventId: z.string(),
});

export class McpToolError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "McpToolError";
    this.code = code;
  }
}

export async function executeMcpTool(
  toolName: string,
  rawArgs: unknown,
  organiserId: string
): Promise<unknown> {
  switch (toolName) {
    case "list_pending_cards": {
      const parsed = ListPendingSchema.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        throw new McpToolError(-32602, "Invalid arguments for list_pending_cards.");
      }
      if (parsed.data.eventId && !isValidUuid(parsed.data.eventId)) {
        throw new McpToolError(-32602, "Invalid eventId UUID.");
      }

      const conditions = ["e.organiser_id = $1"];
      const params: unknown[] = [organiserId];

      if (parsed.data.eventId) {
        params.push(parsed.data.eventId);
        conditions.push(`c.event_id = $${params.length}`);
      }
      if (parsed.data.status) {
        params.push(parsed.data.status);
        conditions.push(`c.status = $${params.length}`);
      } else {
        conditions.push("c.status IN ('pending', 'flagged')");
      }

      const result = await dbQuery(
        `SELECT c.id, c.event_id, c.status, c.language_code, c.full_name_en,
                c.full_name_native, c.prism_confidence, c.flag_reasons, c.created_at
         FROM cards c
         INNER JOIN events e ON e.id = c.event_id
         WHERE ${conditions.join(" AND ")}
         ORDER BY c.created_at DESC
         LIMIT 50`,
        params
      );

      return { count: result.rows.length, cards: result.rows };
    }

    case "approve_card":
    case "revoke_card": {
      const parsed = CardIdSchema.safeParse(rawArgs ?? {});
      if (!parsed.success || !isValidUuid(parsed.data.cardId)) {
        throw new McpToolError(-32602, "A valid cardId UUID is required.");
      }

      const ownership = await dbQuery<{ id: string }>(
        `SELECT c.id
         FROM cards c
         INNER JOIN events e ON e.id = c.event_id
         WHERE c.id = $1 AND e.organiser_id = $2
         LIMIT 1`,
        [parsed.data.cardId, organiserId]
      );
      if (ownership.rows.length === 0) {
        throw new McpToolError(-32602, "Card not found or not owned by organiser.");
      }

      const updated =
        toolName === "approve_card"
          ? await dbQuery(
              `UPDATE cards
               SET status = 'valid', approved_by = $2, approved_at = now()
               WHERE id = $1
               RETURNING id, status, full_name_en, approved_at`,
              [parsed.data.cardId, organiserId]
            )
          : await dbQuery(
              `UPDATE cards
               SET status = 'revoked'
               WHERE id = $1
               RETURNING id, status, full_name_en`,
              [parsed.data.cardId]
            );

      return { card: updated.rows[0] };
    }

    case "get_event_stats": {
      const parsed = EventIdSchema.safeParse(rawArgs ?? {});
      if (!parsed.success || !isValidUuid(parsed.data.eventId)) {
        throw new McpToolError(-32602, "A valid eventId UUID is required.");
      }

      const eventCheck = await dbQuery<{ id: string; name: string }>(
        `SELECT id, name FROM events WHERE id = $1 AND organiser_id = $2 LIMIT 1`,
        [parsed.data.eventId, organiserId]
      );
      if (eventCheck.rows.length === 0) {
        throw new McpToolError(-32602, "Event not found or not owned by organiser.");
      }

      const stats = await dbQuery<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count
         FROM cards
         WHERE event_id = $1
         GROUP BY status`,
        [parsed.data.eventId]
      );

      const counts: Record<string, number> = {
        pending: 0,
        flagged: 0,
        valid: 0,
        expired: 0,
        revoked: 0,
      };
      for (const row of stats.rows) {
        counts[row.status] = Number(row.count);
      }

      return {
        eventId: eventCheck.rows[0].id,
        eventName: eventCheck.rows[0].name,
        counts,
      };
    }

    default:
      throw new McpToolError(-32601, `Unknown MCP tool: ${toolName}`);
  }
}
