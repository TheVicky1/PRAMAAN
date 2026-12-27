/**
 * Records the saved Naam Yatra journeys through a running app.
 *
 *   npm run yatra:record -- "Jyotsna Deshmukh" "Anagha Nambiar"
 *
 * Needs the app (YATRA_URL, default http://localhost:3000) and ffmpeg. Each
 * name is recorded once, and what Sarvam answers is saved as it is. Use only
 * made-up names: the files are public.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const APP = process.env.YATRA_URL ?? "http://localhost:3000";
const FOLDER = "public/yatra";
// The same order as STOPS in src/lib/yatra/stops.ts. A test compares them.
const STOP_IDS = ["kolkata", "chennai", "bengaluru", "hyderabad", "mumbai", "amritsar"];

interface Stop {
  native: string;
  english: string;
  audioBase64: string | null;
}

async function visit(name: string, stopId: string): Promise<Stop> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(`${APP}/api/yatra/stop`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, stopId }),
    });
    const stop = response.ok ? ((await response.json()) as Stop) : null;
    if (stop?.audioBase64) return stop;
    // A full minute says how long to wait. Anything else gets a short pause.
    const seconds = Number(response.headers.get("Retry-After")) || 3;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
  throw new Error(`${stopId} did not answer for ${name}`);
}

/** Small mono MP3 with no metadata. */
function toMp3(wavBase64: string): string {
  const { status, stdout } = spawnSync(
    "ffmpeg",
    ["-loglevel", "error", "-i", "pipe:0", "-map_metadata", "-1", "-ac", "1", "-b:a", "48k", "-id3v2_version", "0", "-write_id3v1", "0", "-f", "mp3", "pipe:1"],
    { input: Buffer.from(wavBase64, "base64"), maxBuffer: 16 * 1024 * 1024 }
  );
  if (status !== 0 || stdout.length === 0) throw new Error("ffmpeg could not convert a clip");
  return stdout.toString("base64");
}

async function record(name: string): Promise<void> {
  const stops: Stop[] = [];
  for (const stopId of STOP_IDS) {
    const stop = await visit(stops.at(-1)?.english ?? name, stopId);
    stops.push({ native: stop.native, english: stop.english, audioBase64: toMp3(stop.audioBase64!) });
  }
  const file = `${FOLDER}/${name.toLowerCase().replace(/ /g, "-")}.json`;
  const recordedOn = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  writeFileSync(file, `${JSON.stringify({ name, recordedOn, stops })}\n`);
  console.log(`${file}: ${[name, ...stops.map((stop) => stop.english)].join(" > ")}`);
}

const names = process.argv.slice(2);
if (names.length === 0) {
  console.error('Usage: npm run yatra:record -- "Made-up Name" ...');
  process.exit(1);
}
mkdirSync(FOLDER, { recursive: true });
for (const name of names) await record(name);
