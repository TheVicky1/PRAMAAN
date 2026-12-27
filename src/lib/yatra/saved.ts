import { sameName } from "@/lib/agnipariksha/match";
import { STOPS, type StopResult } from "./stops";

/**
 * Real journeys, recorded once with made-up names by `scripts/yatra-record.ts`.
 * They play without Sarvam, so the page works when the service is slow or gone.
 */
export const SAVED_NAMES = [
  "Jyotsna Deshmukh",
  "Sumitra Chattopadhyay",
  "Anagha Nambiar",
  "Rukhsana Barbhuiya",
  "Harpreet Dhillon",
  "Sharmila Deshpande",
] as const;

export interface SavedJourney {
  name: string;
  /** Day of the recording, as YYYY-MM-DD. */
  recordedOn: string;
  stops: StopResult[];
}

/** Where the recording of this name is served, or null if there is none. */
export function savedPath(name: string): string | null {
  const saved = SAVED_NAMES.find((candidate) => sameName(candidate, name));
  return saved ? `/yatra/${saved.toLowerCase().replace(/ /g, "-")}.json` : null;
}

export async function loadSaved(path: string): Promise<SavedJourney> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("saved_journey_missing");
  const journey = (await response.json()) as SavedJourney;
  if (journey.stops?.length !== STOPS.length) throw new Error("saved_journey_incomplete");
  return journey;
}

/** Live clips are WAV. Recordings are MP3, so they stay small on a phone. */
export function clipUrl(audioBase64: string): string {
  const type = audioBase64.startsWith("UklGR") ? "audio/wav" : "audio/mpeg";
  return `data:${type};base64,${audioBase64}`;
}
