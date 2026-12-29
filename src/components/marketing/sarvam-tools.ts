/** The Sarvam products PRAMAAN uses, and what is lost without each one. */

/** The part of the sample badge that goes missing. Null: the badge itself stays the same. */
export type BadgePart = "details" | "name" | "script" | "letter" | "match" | "voice";

export type BadgeCheck = "letter" | "match" | "voice";

/** The checks that cannot be ticked when a part is missing. */
export const LOST_CHECKS: Record<BadgePart, readonly BadgeCheck[]> = {
  // No details means no badge, so there is nothing to compare or read back.
  details: ["letter", "match", "voice"],
  // The match compares the name you said with the one on the letter.
  name: ["match"],
  script: [],
  letter: ["letter", "match"],
  match: ["match"],
  voice: ["voice"],
};

export interface SarvamTool {
  id: string;
  name: string;
  does: string;
  without: string;
  part: BadgePart | null;
}

export const SARVAM_TOOLS: readonly SarvamTool[] = [
  { id: "saaras", name: "Saaras", does: "Hears your story for the post and your name for the badge.", without: "Someone at the desk types your name and guesses the spelling.", part: "name" },
  { id: "105b", name: "Sarvam 105B", does: "Writes your four posts, checks them against what you said, and fills in your badge.", without: "You get a paragraph of speech, not a post or a badge.", part: "details" },
  { id: "mayura", name: "Mayura", does: "Checks your name in your own script, and writes it when needed.", without: "Your badge is in English only.", part: "script" },
  { id: "bulbul", name: "Bulbul", does: "Asks the post question aloud, reads your badge back, and says your name in Agnipariksha.", without: "You find the mistake after the badge is printed.", part: "voice" },
  { id: "document-ai", name: "Document AI", does: "Reads your admission letter, and names on paper in Agnipariksha.", without: "You have to say everything, even what is already on paper.", part: "letter" },
  { id: "prism", name: "Sarvam Prism", does: "Compares the name you said with the one on your letter.", without: "A name that does not match goes through unnoticed.", part: "match" },
  { id: "token-factory", name: "Token Factory", does: "Has a second model read the same letter.", without: "Nobody questions what the first model read.", part: null },
  { id: "dictate", name: "Dictate", does: "Lets an organiser speak a whole guest list.", without: "The organiser types the guest list by hand.", part: null },
  { id: "content-studio", name: "Content Studio", does: "Says your name in your own voice, if you agree to it.", without: "Your name is only heard in a standard voice.", part: null },
  { id: "cowork", name: "Cowork", does: "Lets an organiser approve badges from a chat.", without: "Every approval happens in the dashboard.", part: null },
  { id: "voice-agents", name: "Voice Agents", does: "Will answer “Is my badge approved?” We are still building this one.", without: "You ask the organiser and wait for a reply.", part: null },
];
