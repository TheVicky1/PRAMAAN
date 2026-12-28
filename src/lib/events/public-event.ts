import { dbQuery } from "@/lib/db/pool";
import { isValidUuid } from "@/lib/safety/gov-id-guard";
import type { EventThemeConfig } from "@/types/pramaan";

/** What anyone with a link gets to know about an event. */
export interface PublicEvent {
  id: string;
  name: string;
  themeConfig: EventThemeConfig;
  logoUrl: string | null;
  hashtag: string | null;
  socialHandles: string | null;
  issuerName: string;
}

export async function loadPublicEvent(eventId: string): Promise<PublicEvent | null> {
  if (!isValidUuid(eventId)) return null;
  const { rows } = await dbQuery<{
    id: string;
    name: string;
    theme_config: EventThemeConfig;
    logo_url: string | null;
    hashtag: string | null;
    social_handles: string | null;
    issuer_name: string;
  }>(
    `SELECT e.id, e.name, e.theme_config, e.logo_url, e.hashtag, e.social_handles, o.name AS issuer_name
     FROM events e INNER JOIN organisers o ON o.id = e.organiser_id
     WHERE e.id = $1 LIMIT 1`,
    [eventId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    themeConfig: row.theme_config,
    logoUrl: row.logo_url,
    hashtag: row.hashtag,
    socialHandles: row.social_handles,
    issuerName: row.issuer_name,
  };
}
