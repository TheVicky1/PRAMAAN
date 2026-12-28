/**
 * Finds where Sarvam's models go wrong on Indian names and ID card text.
 * Run: npm run break:test                 (all four tests)
 *      npm run break:test -- say hear     (some of them)
 *      npm run break:test -- say --new    (only questions with no saved answers)
 *
 * Every question in break-cases.json is asked 5 times. It counts as a break
 * when at least 4 answers are wrong. Nothing here is part of the website.
 *
 * Needs SARVAM_API_KEY, and ffmpeg for the clips. YATRA_TTS_MODEL adds a
 * second voice to compare with the public one. Its value is never written or
 * printed: results only say "latest" and "public".
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const TRIES = 5;
export const WRONG_TO_BREAK = 4;
const FOLDER = "docs/Mahak/break-test";
/** For each test. The four tests run side by side. */
const AT_ONCE = 4;
/** Sarvam allows about 60 of these a minute. */
const GAP_MS: Record<string, number> = { "/translate": 1_100, "/transliterate": 1_100 };

export interface Answer {
  text: string;
  ok: boolean;
  clip?: string;
}
export interface Result {
  test: "say" | "translate" | "write" | "hear";
  id: string;
  question: string;
  about: string;
  language: string;
  /** What was tested: a voice, or the text with and without our fix. */
  side: string;
  answers: Answer[];
}
interface SayCase { id: string; about: string; language: string; speaker: string; text: string; accept: string[]; /** Written as spoken, so "minus" is not turned back into a sign. */ verbatim?: boolean }
interface HearCase extends Omit<SayCase, "about" | "verbatim"> { hint: string; wrong: string[] }
interface TranslateCase { id: string; text: string; fixed: string; accept: Record<string, string[]> }
interface WriteCase { id: string; name: string; language: string }
interface Cases { say: SayCase[]; translate: TranslateCase[]; write: WriteCase[]; hear: HearCase[] }

/** Letters and digits only, so spacing, dots and the nukta never decide an answer. */
export const plain = (text: string) =>
  text.normalize("NFD").toLowerCase().replace(/[\u093c\u09bc\u0a3c]/g, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "").normalize("NFC");

export const hasAny = (text: string, words: string[]) => words.some((word) => plain(text).includes(plain(word)));

export const wrongCount = (answers: Answer[]) => answers.filter((answer) => !answer.ok).length;

/** An unfinished set of tries never counts as a break. */
export const isBreak = (answers: Answer[]) => answers.length === TRIES && wrongCount(answers) >= WRONG_TO_BREAK;

/** Table cells: one line, no pipes. */
const cell = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();

export function writeReport(results: Result[], date: string): string {
  const score = ({ answers }: Result) => `${wrongCount(answers)} of ${answers.length} wrong${isBreak(answers) ? " **(break)**" : ""}`;
  const heard = ({ answers }: Result) =>
    [...new Set(answers.map((answer) => answer.text))].map(cell).join("<br>");
  const clips = ({ answers }: Result) =>
    answers.flatMap(({ clip }, i) => (clip ? [`[${i + 1}](${clip})`] : [])).join(" ") || "none";
  const of = (test: Result["test"]) => results.filter((result) => result.test === test);
  const table = (head: string[], rows: string[][]) =>
    [head, head.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");

  const count = (test: Result["test"], side?: string) => {
    const asked = of(test).filter((result) => !side || result.side === side);
    return `${asked.filter(({ answers }) => isBreak(answers)).length} of ${asked.length}`;
  };
  const hinted = of("hear").filter(({ side }) => side !== "no hint");

  return `# Where Sarvam's models break on Indian names

Tested on ${date} with \`npm run break:test\`. This page is written by the script from \`results.json\`. Please do not edit it by hand.

**How to read it.** Every question is asked ${TRIES} times. It is a break only when at least ${WRONG_TO_BREAK} answers are wrong. All people are made up. "Latest" is Sarvam's latest TTS model. "Public" is \`bulbul:v4-flash\`.

## In short

| Test | Questions that broke | What PRAMAAN does |
| --- | --- | --- |
| Translate D/o and W/o | ${count("translate", "as it is")}. With our fix: ${count("translate", "our fix")} | Writes "daughter of", "son of" and "wife of" in full before the badge is read back |
| Say, latest voice | ${count("say", "latest")} | Speaks the name in its own script, says "negative" for a minus blood group, and says names in capitals as normal names |
| Say, public voice | ${count("say", "public")} | The same |
| Write to Tamil and back | ${count("write")} | Shows both spellings to the owner, who confirms or corrects them |
| Hear with a wrong hint | ${hinted.filter(({ answers }) => isBreak(answers)).length} of ${hinted.length} | Never sends names as hints |

Many questions were picked because they looked hard, so these are not error rates for everyday names.

## 1. Translate: short forms on ID cards

Admission letters print D/o (daughter of) and W/o (wife of). "Our fix" writes the words out before translating.

${table(["Text", "Language", "Text as it is", "Answer", "With our fix"], of("translate").filter((r) => r.side === "as it is").map((r) => {
    const fixed = of("translate").find((other) => other.side === "our fix" && other.id === r.id && other.language === r.language);
    return [cell(r.question), r.language, score(r), heard(r), fixed ? score(fixed) : "not tested"];
  }))}

## 2. Say: the voice

Another Sarvam model, \`saaras:v4\`, writes down what it hears. It can make mistakes too, so the clips are here to check by ear.

${table(["Text", "Why we ask", "Voice", "Result", "What was heard", "Clips"], of("say").map((r) => [cell(r.question), r.about, r.side, score(r), heard(r), clips(r)]))}

## 3. Write: English letters to Tamil and back

${table(["Name", "Result", "Came back as"], of("write").map((r) => [r.question, score(r), heard(r)]))}

## 4. Hear: speech to text with a wrong hint

Speech to text can be given names to listen for. Here the hint is a name that nobody says.

${table(["Spoken", "Hint", "Result", "Written down"], of("hear").map((r) => [cell(r.question), r.side, score(r), heard(r)]))}
`;
}

class HttpError extends Error {}

const nextStart: Record<string, number> = {};

/** Waits for this call's turn, for the calls that have a minute limit. */
async function turn(path: string): Promise<void> {
  const start = Math.max(Date.now(), nextStart[path] ?? 0);
  nextStart[path] = start + (GAP_MS[path] ?? 0);
  await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
}

/** Sarvam's own error text can repeat the model setting, so only the status is kept. */
async function sarvam(path: string, body: FormData | object): Promise<Record<string, unknown>> {
  const form = body instanceof FormData;
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    await turn(path);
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

async function speak(text: string, language: string, speaker: string, model: string): Promise<Buffer> {
  const { audios } = await sarvam("/text-to-speech", { text, language_code: language, speaker, model });
  return Buffer.from((audios as string[])[0], "base64");
}

async function listen(wav: Buffer, language: string, hint?: string, verbatim = false): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "name.wav");
  form.append("model", "saaras:v4");
  form.append("language_code", language);
  form.append("mode", hint ? "codemix" : verbatim ? "verbatim" : "transcribe");
  if (hint) form.append("keyterms", JSON.stringify([hint]));
  return String((await sarvam("/speech-to-text", form)).transcript ?? "");
}

const translate = async (input: string, language: string) =>
  String((await sarvam("/translate", { input, source_language_code: "en-IN", target_language_code: language, model: "mayura:v1", mode: "formal" })).translated_text ?? "");

const convert = async (input: string, from: string, to: string) =>
  String((await sarvam("/transliterate", { input, source_language_code: from, target_language_code: to, spoken_form: false })).transliterated_text ?? "");

/** Small mono MP3 with no metadata. */
function saveClip(wav: Buffer, name: string): string {
  mkdirSync(`${FOLDER}/clips`, { recursive: true });
  const { status } = spawnSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", "pipe:0", "-map_metadata", "-1", "-ac", "1", "-b:a", "48k", "-id3v2_version", "0", "-write_id3v1", "0", `${FOLDER}/clips/${name}`],
    { input: wav }
  );
  if (status !== 0) throw new Error("ffmpeg could not save a clip");
  return `clips/${name}`;
}

type Job = Omit<Result, "answers"> & { ask: () => Promise<Answer & { wav?: Buffer }> };

function jobsFor(test: string, cases: Cases): Job[] {
  const voices = { latest: process.env.YATRA_TTS_MODEL?.trim(), public: "bulbul:v4-flash" };
  if (test === "say") {
    return cases.say.flatMap(({ id, about, language, speaker, text, accept, verbatim }) =>
      Object.entries(voices).flatMap(([side, model]) => {
        if (!model) return [];
        const ask = async () => {
          const wav = await speak(text, language, speaker, model);
          const heard = await listen(wav, language, undefined, verbatim);
          return { text: heard, ok: hasAny(heard, accept), wav };
        };
        return [{ test, id, question: text, about, language, side, ask }];
      })
    );
  }
  if (test === "translate") {
    return cases.translate.flatMap(({ id, text, fixed, accept }) =>
      Object.entries(accept).flatMap(([language, words]) =>
        [["as it is", text], ["our fix", fixed]].map(([side, input]): Job => ({
          test, id, question: text, about: "", language, side,
          ask: async () => {
            const answer = await translate(input, language);
            return { text: answer, ok: hasAny(answer, words) };
          },
        }))
      )
    );
  }
  if (test === "write") {
    return cases.write.map(({ id, name, language }) => ({
      test, id, question: name, about: "", language, side: "round trip",
      ask: async () => {
        const back = await convert(await convert(name, "en-IN", language), language, "en-IN");
        return { text: back, ok: plain(back) === plain(name) };
      },
    }));
  }
  if (test === "hear") {
    return cases.hear.flatMap(({ id, language, speaker, text, accept, hint, wrong }) =>
      [null, hint].map((given): Job => ({
        test, id, question: text, about: "", language, side: given ?? "no hint",
        ask: async () => {
          const heard = await listen(await speak(text, language, speaker, voices.public), language, given ?? undefined);
          return { text: heard, ok: given ? !hasAny(heard, wrong) : hasAny(heard, accept) };
        },
      }))
    );
  }
  throw new Error(`Unknown test "${test}". Use say, translate, write or hear.`);
}

async function main(): Promise<void> {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (!process.env.SARVAM_API_KEY?.trim()) throw new Error("SARVAM_API_KEY is not set.");
  const cases = JSON.parse(readFileSync("scripts/break-cases.json", "utf8")) as Cases;
  const onlyNew = process.argv.includes("--new");
  const named = process.argv.slice(2).filter((arg) => arg !== "--new");
  const tests = named.length ? named : ["translate", "say", "write", "hear"];
  if (tests.includes("say") && !process.env.YATRA_TTS_MODEL?.trim()) console.warn("YATRA_TTS_MODEL is empty, so only the public voice is tested.");

  const path = `${FOLDER}/results.json`;
  const old = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as { results: Result[] }).results : [];
  const same = (a: Omit<Result, "answers">, b: Omit<Result, "answers">) =>
    a.test === b.test && a.id === b.id && a.language === b.language && a.side === b.side && a.question === b.question;
  const jobs = tests
    .flatMap((test) => jobsFor(test, cases))
    .filter((job) => !onlyNew || !old.some((result) => same(result, job) && result.answers.length === TRIES));
  const found = jobs.map((): (Answer & { wav?: Buffer })[] => []);
  const queues = tests.map((test) =>
    jobs.flatMap((job, i) => (job.test === test ? Array.from({ length: TRIES }, () => ({ job, i })) : []))
  );
  let failed = 0;
  await Promise.all(
    queues.flatMap((queue) => Array.from({ length: AT_ONCE }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        try {
          found[next.i].push(await next.job.ask());
        } catch (error) {
          failed++;
          console.error(`${next.job.test} ${next.job.id} ${next.job.side}: ${error instanceof HttpError ? error.message : "failed"}`);
        }
      }
    }))
  );

  // A test that ran again replaces its old answers. The others stay.
  if (!onlyNew && tests.includes("say")) rmSync(`${FOLDER}/clips`, { recursive: true, force: true });
  // When one voice breaks, both are saved, so they can be compared.
  const toSave = new Set(jobs.flatMap((job, i) => (job.test === "say" && isBreak(found[i]) ? [job.id] : [])));
  const fresh = jobs.map(({ test, id, question, about, language, side }, i): Result => ({
    test, id, question, about, language, side,
    answers: found[i].map(({ wav, text, ok }, n) => ({
      text, ok, ...(wav && toSave.has(id) && { clip: saveClip(wav, `${id}-${side}-${n + 1}.mp3`) }),
    })),
  }));
  const results = [...old.filter((result) => (onlyNew ? !jobs.some((job) => same(result, job)) : !tests.includes(result.test))), ...fresh];
  const date = new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
  const files = { [path]: `${JSON.stringify({ date, results }, null, 1)}\n`, [`${FOLDER}/README.md`]: writeReport(results, date) };
  const secret = process.env.YATRA_TTS_MODEL?.trim();
  if (secret && secret !== "bulbul:v4-flash" && Object.values(files).some((text) => text.includes(secret))) {
    throw new Error("The report would name the private model, so nothing was written.");
  }
  mkdirSync(FOLDER, { recursive: true });
  for (const [file, text] of Object.entries(files)) writeFileSync(file, text);

  for (const { test, id, language, side, answers } of fresh) {
    console.log(`${isBreak(answers) ? "BREAK" : "ok   "} ${test} ${id} ${language} [${side}]: ${wrongCount(answers)} of ${answers.length} wrong`);
  }
  if (failed) throw new Error(`${failed} questions got no answer. Run those tests again.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "failed");
    process.exit(1);
  });
}
