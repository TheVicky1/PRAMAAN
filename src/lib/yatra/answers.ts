import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { STOP_IDS } from "./stops";

const StopIdSchema = z.enum(STOP_IDS);

/**
 * What the owner told us about one journey. `.strict()` refuses any other
 * field, so a name can never be stored here by mistake.
 */
export const AnswerSchema = z
  .object({
    /** Different spellings seen, with the owner's own. One means no change. */
    spellings: z.number().int().min(1).max(STOP_IDS.length + 1),
    /** How many of those the owner really uses. */
    ownSpellings: z.number().int().min(1),
    changedAt: z.array(StopIdSchema).max(STOP_IDS.length),
    /** The stop where it stopped being their name. Null if it never did. */
    brokeAt: StopIdSchema.nullable(),
  })
  .strict()
  .refine((answer) => answer.ownSpellings <= answer.spellings)
  .refine((answer) => new Set(answer.changedAt).size === answer.changedAt.length)
  // A name can only break at a stop that changed it.
  .refine((answer) => answer.brokeAt === null || answer.changedAt.includes(answer.brokeAt))
  // Every new spelling needs a stop that made it.
  .refine((answer) => answer.changedAt.length >= answer.spellings - 1)
  .refine((answer) => answer.spellings > 1 || (answer.changedAt.length === 0 && answer.brokeAt === null));

export type YatraAnswer = z.infer<typeof AnswerSchema>;

export async function saveAnswer(answer: YatraAnswer): Promise<void> {
  await dbQuery(
    `INSERT INTO yatra_answers (spellings, own_spellings, changed_at, broke_at)
     VALUES ($1, $2, $3, $4)`,
    [answer.spellings, answer.ownSpellings, answer.changedAt, answer.brokeAt]
  );
}
