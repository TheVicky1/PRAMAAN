import type { Metadata } from "next";
import { Scoreboard, ScoreboardUnavailable } from "@/components/agnipariksha/Scoreboard";
import { loadStats } from "@/lib/agnipariksha/stats";

// Read on every visit, so a volunteer who withdraws consent disappears at once.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agnipariksha scoreboard | PRAMAAN",
  description: "How often Sarvam's models get real Indian names right, judged by the people who own them.",
};

export default async function ScoreboardPage() {
  const stats = await loadStats().catch((error: unknown) => {
    console.error("Agnipariksha scoreboard failed:", error);
    return null;
  });
  return stats ? <Scoreboard stats={stats} /> : <ScoreboardUnavailable />;
}
