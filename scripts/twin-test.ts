/**
 * The Twin Test. Two real names can differ by one sound, like मीना and मीणा.
 * Do Sarvam's models keep them apart, or do both people get the same name?
 *
 * Run: node --experimental-strip-types scripts/twin-test.ts run     (calls Sarvam, about 5 minutes)
 *      node --experimental-strip-types scripts/twin-test.ts score   (adds what people heard, no calls)
 *
 * Each run adds 5 tries per name to the ones already saved. Answers change from
 * run to run, so one run is not enough. Delete results.json to start again.
 *
 * `run` also makes listen.html. A person hears each clip without seeing the
 * name and picks the twin they heard. Only that can tell a voice that said the
 * wrong name from an ear that wrote the wrong name.
 *
 * Nothing here is part of the website. Needs SARVAM_API_KEY and ffmpeg.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Tries per name in one run. */
export const TRIES = 5;
/** A name is lost when at least this share of its tries come back as its twin. */
export const LOST_SHARE = 0.8;
const CLIPS_PER_NAME = 3;
const AT_ONCE = 8;
const FOLDER = "docs/Mahak/twin-test";
const VOICE = "bulbul:v4-flash";
const EAR = "saaras:v4";

export interface Name { native: string; en: string }
/** sound: they sound different. spelling: they sound the same. control: easy, to check the listener. */
export interface Pair { language: string; kind: "sound" | "spelling" | "control"; names: [Name, Name] }
export interface Try {
  /** What the ear wrote in the name's own script. */
  heard: string;
  own: boolean;
  twin: boolean;
  /** Would Agnipariksha's automatic check have accepted this clip for the twin? */
  passesAsTwin: boolean;
  clip?: string;
}
/** tries[0] are clips of names[0], tries[1] of names[1]. */
export interface Result extends Pair { tries: [Try[], Try[]] }
export interface Sheet { listener: string; answers: Record<string, string> }
interface Cases { languages: Record<string, { name: string; speaker: string; sentence: string }>; pairs: Pair[] }

const swaps = (tries: Try[]) => tries.filter((one) => one.twin).length;

/** Which name was lost: 0, 1 or null. Less than one full run never counts as a loss. */
export function lostName({ tries }: Result): 0 | 1 | null {
  const lost = tries.map((list) => list.length >= TRIES && swaps(list) / list.length >= LOST_SHARE);
  if (lost[0] === lost[1]) return null;
  return lost[0] ? 0 : 1;
}

/** The chance of at least `right` correct answers out of `total` by guessing between two names. */
export function guessChance(right: number, total: number): number {
  let ways = 1;
  let sum = 0;
  for (let k = 0; k <= total; k++) {
    if (k >= right) sum += ways;
    ways = (ways * (total - k)) / (k + 1);
  }
  return sum / 2 ** total;
}

/** People hear the difference: the ear lost the name. They can't: the voice never said it. */
export function blame(right: number, total: number): string {
  if (total < 6) return "not enough answers yet";
  if (right / total >= 0.75 && guessChance(right, total) <= 0.05) return "the ear (speech to text)";
  if (total >= 12 && right / total <= 0.6) return "probably the voice (text to speech)";
  return "unclear";
}

/** A listener who misses the easy control clips was guessing, or does not know the language. */
export function goodLanguages(sheet: Sheet, results: Result[]): Set<string> {
  const good = new Set<string>();
  for (const language of new Set(results.map((result) => result.language))) {
    const { right, total } = tally([sheet], results.filter((r) => r.kind === "control" && r.language === language));
    if (total > 0 && right / total >= 0.75) good.add(language);
  }
  return good;
}

/** "I can't tell" counts as not right. */
export function tally(sheets: Sheet[], results: Result[]): { right: number; total: number } {
  let right = 0;
  let total = 0;
  for (const { names, tries } of results) {
    names.forEach((name, side) => {
      for (const { clip } of tries[side]) {
        if (!clip) continue;
        for (const { answers } of sheets) {
          if (!Object.hasOwn(answers, clip)) continue;
          total++;
          if (answers[clip] === name.native) right++;
        }
      }
    });
  }
  return { right, total };
}

export function writeReport(results: Result[], sheets: Sheet[], languages: Cases["languages"], date: string): string {
  const table = (head: string[], rows: string[][]) =>
    [head, head.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");
  const shown = ({ native, en }: Name) => `${native} (${en})`;
  const tested = results.filter((result) => result.kind !== "control");
  const lost = tested.flatMap((result) => {
    const side = lostName(result);
    return side === null ? [] : [{ result, name: result.names[side], tries: result.tries[side], twin: result.names[1 - side], twinTries: result.tries[1 - side] }];
  });
  const bySound = lost.filter(({ result }) => result.kind === "sound");
  const bySpelling = lost.filter(({ result }) => result.kind === "spelling");
  const soundTries = tested.filter((result) => result.kind === "sound").flatMap((result) => result.tries.flat());
  const fooled = soundTries.filter((one) => one.passesAsTwin).length;
  const oneWay = lost.filter(({ twinTries }) => swaps(twinTries) === 0).length;
  const checked = sheets.map((sheet) => ({ sheet, good: goodLanguages(sheet, results) }));
  const used = checked.filter(({ good }) => good.size > 0).length;
  const each = tested[0]?.tries[0].length ?? 0;
  const row = ({ result, name, tries, twin, twinTries }: (typeof lost)[number]) => [
    languages[result.language].name, shown(name), shown(twin), `${swaps(tries)} of ${tries.length}`, `${swaps(twinTries)} of ${twinTries.length}`,
  ];
  const head = ["Language", "Name", "Written as its twin", "Times lost", "Times the twin was lost"];

  return `# The Twin Test: does Sarvam keep two people apart?

Tested on ${date} with \`scripts/twin-test.ts\`. This page is written by the script from \`results.json\`. Please do not edit it by hand.

Two real names can differ by one sound, like मीना and मीणा. The voice (\`${VOICE}\`) says each name ${each} times and the ear (\`${EAR}\`) writes down what it hears. A name is **lost** when at least ${LOST_SHARE * 100}% of its tries come back as its twin.

## In short

- **${lost.length} of ${tested.length} pairs lost a name.** In ${oneWay} of those ${lost.length}, the twin itself was never lost.
- **An automatic check can miss it.** Agnipariksha's own check (voice, then ear) accepted the wrong twin for ${fooled} of ${soundTries.length} clips (${Math.round((fooled / Math.max(1, soundTries.length)) * 100)}%). This is why the owner of the name must be the judge.

## Names lost to a twin that sounds different

${table(head, bySound.map(row))}

## Names lost to a twin that sounds the same

No ear can hear these apart. The only fix is to ask the owner which spelling is theirs.

${table(head, bySpelling.map(row))}

## Whose mistake is it?

The machines can't answer this. If the voice says मीना for मीणा, the ear is right to write मीना. So a person listens without seeing the name and picks the twin they hear.

- People hear the difference: **the ear** lost the name.
- People can't hear it either: **probably the voice** never said it.

${
  sheets.length === 0
    ? "**Nobody has listened yet.** Open `listen.html`, listen in the languages you know, and put the file it saves in `answers/`. Then run the `score` step."
    : `${sheets.length} answer ${sheets.length === 1 ? "sheet" : "sheets"}, ${used} used. An answer counts only in a language where the listener got at least 3 of 4 easy clips right. "I can't tell" counts as not right. Guessing gives about half.\n\n${table(
        ["Language", "Pair", "People were right", "Who lost the name"],
        bySound.map(({ result }) => {
          const { right, total } = tally(checked.filter(({ good }) => good.has(result.language)).map(({ sheet }) => sheet), [result]);
          return [languages[result.language].name, result.names.map(({ native }) => native).join(" / "), `${right} of ${total}`, blame(right, total)];
        })
      )}`
}

## Limits

- Answers change from run to run, so borderline names can move in or out of these lists. More runs make them steadier.
- The speaker is a computer voice with no noise. Real people in a real hall may do better or worse.
- The pairs were picked because they looked hard, so these are not error rates for everyday names.
- A few twins share one English spelling (मीना and मीणा are both Meena). The automatic check accepts the English spelling too, so it can never tell those apart.
- Some twins are very close in everyday speech, and many people say them the same way.
- The names are common Indian names, not real volunteers.
`;
}

/** One file with no outside parts. It holds no answers: clip names are random. */
export function writePage(results: Result[], languages: Cases["languages"]): string {
  const clips = results.flatMap(({ language, names, tries }) => tries.flat().flatMap(({ clip }) => (clip ? [{ clip, language, names }] : [])));
  // Sorted by the random name, so the order gives nothing away either.
  clips.sort((a, b) => a.clip.localeCompare(b.clip));
  const known = Object.fromEntries([...new Set(clips.map((one) => one.language))].map((code) => [code, languages[code].name]));
  const data = JSON.stringify({ clips, languages: known }).replace(/</g, "\\u003c");
  return readFileSync("scripts/twin-test-page.html", "utf8").replace("/*DATA*/null", () => data);
}

class HttpError extends Error {}

async function sarvam(path: string, body: FormData | object): Promise<Record<string, unknown>> {
  const form = body instanceof FormData;
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    try {
      const response = await fetch(`${process.env.SARVAM_API_BASE_URL ?? "https://api.sarvam.ai"}${path}`, {
        method: "POST",
        headers: { "api-subscription-key": process.env.SARVAM_API_KEY!.trim(), ...(!form && { "Content-Type": "application/json" }) },
        body: form ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      if (response.ok) return (await response.json()) as Record<string, unknown>;
      status = response.status;
    } catch {
      // No answer. Worth another try, like a busy server.
    }
    if (attempt === 4 || (status >= 400 && status < 429)) throw new HttpError(`${path} answered ${status || "nothing"}`);
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
}

async function speak(text: string, language: string, speaker: string): Promise<Buffer> {
  const { audios } = await sarvam("/text-to-speech", { text, language_code: language, speaker, model: VOICE });
  return Buffer.from((audios as string[])[0], "base64");
}

async function listen(wav: Buffer, language: string, mode: "transcribe" | "codemix"): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "name.wav");
  form.append("model", EAR);
  form.append("language_code", language);
  form.append("mode", mode);
  return String((await sarvam("/speech-to-text", form)).transcript ?? "").trim();
}

/** Small mono MP3 with a random name and no metadata. */
function saveClip(wav: Buffer): string {
  const clip = `clips/${randomBytes(6).toString("hex")}.mp3`;
  const { status } = spawnSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", "pipe:0", "-map_metadata", "-1", "-ac", "1", "-b:a", "48k", "-id3v2_version", "0", "-write_id3v1", "0", `${FOLDER}/${clip}`],
    { input: wav }
  );
  if (status !== 0) throw new Error("ffmpeg could not save a clip");
  return clip;
}

function readSheets(): Sheet[] {
  const folder = `${FOLDER}/answers`;
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      const sheet = JSON.parse(readFileSync(`${folder}/${file}`, "utf8")) as Sheet;
      if (!sheet.answers || typeof sheet.answers !== "object") throw new Error(`${file} is not an answer sheet.`);
      return sheet;
    });
}

async function run(cases: Cases, old: Result[]): Promise<Result[]> {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (!process.env.SARVAM_API_KEY?.trim()) throw new Error("SARVAM_API_KEY is not set.");
  if (readSheets().length > 0) throw new Error("People have already listened to these clips. Move their answers away before making new clips.");
  // The same check the Agnipariksha runner uses.
  const { containsName } = (await import(pathToFileURL("src/lib/agnipariksha/match.ts").href)) as {
    containsName: (sentence: string, name: string) => boolean;
  };

  const found = cases.pairs.map(() => [[], []] as [(Try & { wav: Buffer })[], (Try & { wav: Buffer })[]]);
  let queue = Array.from({ length: TRIES }, () => cases.pairs.flatMap((_, i) => [{ i, side: 0 }, { i, side: 1 }])).flat();
  let failed: typeof queue = [];
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { language, names } = cases.pairs[next.i];
      const [own, twin] = [names[next.side], names[1 - next.side]];
      const { speaker, sentence } = cases.languages[language];
      try {
        const wav = await speak(sentence.replace("{name}", own.native), language, speaker);
        const [heard, mixed] = await Promise.all([listen(wav, language, "transcribe"), listen(wav, language, "codemix")]);
        found[next.i][next.side].push({
          heard, wav,
          own: containsName(heard, own.native),
          twin: containsName(heard, twin.native),
          passesAsTwin: containsName(mixed, twin.native) || containsName(mixed, twin.en),
        });
      } catch (error) {
        failed.push(next);
        console.error(`${language} ${own.native}: ${error instanceof HttpError ? error.message : "failed"}`);
      }
    }
  };
  // Clips with no answer are asked again after the others, so a short network problem does not waste the run.
  for (let round = 0; round < 3 && queue.length > 0; round++) {
    failed = [];
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    queue = failed;
  }
  if (queue.length > 0) throw new Error(`${queue.length} clips got no answer, so nothing was written. Please run it again.`);

  rmSync(`${FOLDER}/clips`, { recursive: true, force: true });
  mkdirSync(`${FOLDER}/clips`, { recursive: true });
  const results = cases.pairs.map((pair, i): Result => {
    const before = old.find((one) => one.names.every(({ native }, side) => native === pair.names[side].native) && one.language === pair.language);
    const earlier = (side: 0 | 1) => (before?.tries[side] ?? []).map(({ heard, own, twin, passesAsTwin }): Try => ({ heard, own, twin, passesAsTwin }));
    return { ...pair, tries: [[...earlier(0), ...found[i][0]], [...earlier(1), ...found[i][1]]] };
  });
  const lost = results.map((result) => (result.kind === "sound" ? lostName(result) : null));
  const toHear = new Set(results.filter((_, i) => lost[i] !== null).map((result) => result.language));
  return results.map((result, i) => {
    const control = result.kind === "control" && toHear.has(result.language);
    const tries = result.tries.map((list, side) => {
      let left = control ? 2 : lost[i] === null ? 0 : CLIPS_PER_NAME;
      return (list as (Try & { wav?: Buffer })[]).map(({ wav, ...one }) => {
        // For the lost name, only clips that were really lost. A control may be spelled another way.
        const wanted = wav && left > 0 && (control ? !one.twin : lost[i] === side ? one.twin : one.own);
        if (!wanted) return one;
        left--;
        return { ...one, clip: saveClip(wav) };
      });
    }) as [Try[], Try[]];
    return { ...result, tries };
  });
}

async function main(): Promise<void> {
  const step = process.argv[2];
  if (step !== "run" && step !== "score") throw new Error("Use: twin-test.ts run, or twin-test.ts score");
  const cases = JSON.parse(readFileSync("scripts/twin-pairs.json", "utf8")) as Cases;
  const path = `${FOLDER}/results.json`;
  const saved =
    step === "run"
      ? {
          results: await run(cases, existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as { results: Result[] }).results : []),
          date: new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" }),
        }
      : (JSON.parse(readFileSync(path, "utf8")) as { date: string; results: Result[] });
  if (step === "run") {
    writeFileSync(path, `${JSON.stringify({ date: saved.date, results: saved.results }, null, 1)}\n`);
  }
  writeFileSync(`${FOLDER}/listen.html`, writePage(saved.results, cases.languages));
  const report = writeReport(saved.results, readSheets(), cases.languages, saved.date);
  writeFileSync(`${FOLDER}/README.md`, report);
  console.log(report.slice(report.indexOf("## In short"), report.indexOf("## Limits")));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "failed");
    process.exit(1);
  });
}
