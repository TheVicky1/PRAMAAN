import { dbQuery } from "@/lib/db/pool";

/**
 * Of the clips the owner rejected, the share that the automatic check had
 * passed. Null while no owner has rejected a clip: 0% would be a false claim.
 */
export function gapNumberPercent(rejected: number, rejectedButAutoPassed: number): number | null {
  if (rejected === 0) return null;
  return Math.round((rejectedButAutoPassed / rejected) * 1000) / 10;
}

export async function loadGapNumber(): Promise<{ percent: number | null; rejected: number }> {
  const { rows } = await dbQuery<{ rejected: number; auto_passed: number }>(
    `SELECT count(*)::int AS rejected,
            (count(*) FILTER (WHERE auto_passed))::int AS auto_passed
     FROM agnipariksha_results
     WHERE step = 'say' AND owner_passed = false`
  );
  const { rejected, auto_passed } = rows[0];
  return { percent: gapNumberPercent(rejected, auto_passed), rejected };
}
