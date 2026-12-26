"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sameName } from "@/lib/agnipariksha/match";
import { MAX_NAME_LENGTH, cleanName, distinctSpellings } from "@/lib/yatra/names";
import { HOME, STOPS, type StopResult } from "@/lib/yatra/stops";
import { RouteMap } from "./RouteMap";
import { StationBoard } from "./StationBoard";

const SAMPLES = ["Jyotsna Deshmukh", "Sumitra Chattopadhyay", "Anagha Nambiar"];
/** A silent clip. Phones only allow sound that starts from a tap. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
const LONGEST_CLIP_MS = 7000;
const QUIET_STOP_MS = 1500;
/** Past this a station counts as not answering, so nobody waits forever. */
const STOP_TIMEOUT_MS = 40_000;
/** The shared limit resets every minute, so a longer wait is another limit. */
const LONGEST_QUEUE_S = 60;
const MAX_QUEUES = 5;

class StopError extends Error {}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Asks for one stop. When the line is busy it waits its turn and asks again. */
async function fetchStop(
  name: string,
  stopId: string,
  onQueue: (waiting: boolean) => void,
  stillWanted: () => boolean
): Promise<StopResult> {
  for (let queued = 0; ; queued++) {
    const answer = await askStop(name, stopId);
    if (typeof answer !== "number") return answer;
    if (answer > LONGEST_QUEUE_S || queued >= MAX_QUEUES || !stillWanted()) {
      throw new StopError("Too many journeys right now. Please wait a few minutes and continue.");
    }
    onQueue(true);
    await wait(answer * 1000);
    onQueue(false);
    if (!stillWanted()) throw new StopError("This journey was replaced.");
  }
}

/** The stop, or how many seconds to wait before asking again. */
async function askStop(name: string, stopId: string): Promise<StopResult | number> {
  let response: Response;
  try {
    response = await fetch("/api/yatra/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, stopId }),
      signal: AbortSignal.timeout(STOP_TIMEOUT_MS),
    });
  } catch {
    throw new StopError("This station could not be reached. Check your internet and continue.");
  }
  if (response.status === 429) return Number(response.headers.get("Retry-After")) || Infinity;
  if (!response.ok) throw new StopError("This station did not answer. You can continue from here.");
  return (await response.json()) as StopResult;
}

export function Yatra() {
  const [draft, setDraft] = useState("");
  const [start, setStart] = useState<string | null>(null);
  const [results, setResults] = useState<StopResult[]>([]);
  const [travelling, setTravelling] = useState(false);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  /** Goes up when a journey is replaced, so an old one stops by itself. */
  const journey = useRef(0);
  const latest = useRef<HTMLLIElement>(null);

  const home = results.length === STOPS.length && !travelling;

  useEffect(
    () => () => {
      journey.current += 1;
      audio.current?.pause();
    },
    []
  );

  useEffect(() => {
    if (results.length === 0) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    latest.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [results.length, home]);

  /** Resolves when the clip ends, fails, is replaced, or takes too long. */
  function play(audioBase64: string): Promise<void> {
    const player = audio.current;
    if (!player) return Promise.resolve();
    player.pause();
    player.src = `data:audio/wav;base64,${audioBase64}`;
    return new Promise((resolve) => {
      const timer = setTimeout(finish, LONGEST_CLIP_MS);
      function finish() {
        clearTimeout(timer);
        for (const event of ["ended", "error", "pause"]) player!.removeEventListener(event, finish);
        resolve();
      }
      for (const event of ["ended", "error", "pause"]) player.addEventListener(event, finish);
      player.play().catch(finish);
    });
  }

  async function travel(from: string, done: StopResult[]) {
    const id = ++journey.current;
    const current = () => journey.current === id;
    setTravelling(true);
    setQueued(false);
    setError(null);
    try {
      const visited = [...done];
      const load = () => {
        const next = STOPS[visited.length];
        if (!next) return null;
        const onQueue = (waiting: boolean) => {
          if (current()) setQueued(waiting);
        };
        return fetchStop(visited.at(-1)?.english ?? from, next.id, onQueue, current);
      };
      let coming = load();
      while (coming) {
        const result = await coming;
        if (!current()) return;
        visited.push(result);
        setResults([...visited]);
        // Fetch the next stop while this one is being spoken.
        coming = load();
        coming?.catch(() => {});
        await (result.audioBase64
          ? play(result.audioBase64)
          : wait(QUIET_STOP_MS));
        if (!current()) return;
      }
    } catch (failure) {
      if (current()) setError(failure instanceof StopError ? failure.message : "Something went wrong. You can continue from here.");
    } finally {
      if (current()) setTravelling(false);
    }
  }

  function depart(raw: string) {
    const name = cleanName(raw);
    if (!name) {
      setError("Please type your name in English letters, for example Jyotsna Deshmukh.");
      return;
    }
    audio.current ??= new Audio();
    audio.current.src = SILENCE;
    audio.current.play().catch(() => {});
    setStart(name);
    setResults([]);
    void travel(name, []);
  }

  function startAgain() {
    journey.current += 1;
    audio.current?.pause();
    setStart(null);
    setResults([]);
    setError(null);
    setTravelling(false);
    setDraft("");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper font-brand text-ink">
      <header className="border-b-4 border-ink bg-signal">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link href="/" className="font-display text-2xl">PRAMAAN</Link>
          <span className="font-semibold">Naam Yatra</span>
        </div>
      </header>

      {start === null ? (
        <main className="mx-auto grid w-full max-w-5xl grow items-center gap-10 px-5 py-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h1 className="font-display text-[clamp(2.4rem,8vw,4.2rem)] leading-[1.05] text-balance">Send your name across India</h1>
            <p className="mt-4 max-w-[34ch] text-xl text-ink-soft">
              It will be written in six scripts, one after another. Will it come home as you?
            </p>
            <form
              className="mt-8 max-w-lg"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                depart(draft);
              }}
            >
              <label htmlFor="traveller" className="text-lg font-semibold">Your full name, in English letters</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="traveller"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="name"
                  aria-invalid={error !== null}
                  aria-describedby="traveller-note"
                  className="min-h-13 w-full border-2 border-ink bg-white px-4 text-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                />
                <button type="submit" className="min-h-13 shrink-0 bg-ink px-6 text-lg font-bold text-paper hover:bg-night focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt">
                  Start the journey
                </button>
              </div>
              {error && <p role="alert" className="mt-3 font-semibold text-geru">{error}</p>}
              <p id="traveller-note" className="mt-3 text-ink-soft">
                We send your name to Sarvam to write and speak it. We do not save it to our database. Turn your sound on.
              </p>
            </form>
            <p className="mt-6 font-semibold">Or send a made-up name:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SAMPLES.map((name) => (
                <button key={name} type="button" onClick={() => depart(name)} className="min-h-11 rounded-full border-2 border-ink px-4 hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt">
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="mx-auto w-full max-w-[17rem] lg:max-w-sm">
            <RouteMap reached={0} home={false} />
          </div>
        </main>
      ) : (
        <main className="mx-auto grid w-full max-w-5xl grow gap-8 px-5 py-8 lg:grid-cols-[1fr_1.4fr]">
          <h1 className="sr-only">The journey of {start}</h1>
          <div className="mx-auto w-full max-w-[13rem] lg:sticky lg:top-8 lg:max-w-sm lg:self-start">
            <RouteMap reached={results.length} home={home} />
          </div>
          <div className="min-w-0">
            <p className="text-lg text-ink-soft">Left {HOME.city} as</p>
            <p className="text-3xl font-bold break-words">{start}</p>
            <ol className="mt-6 space-y-8 border-l-4 border-dashed border-ink/30 pl-5" aria-live="polite">
              {results.map((result, index) => (
                <li key={STOPS[index].id} ref={index === results.length - 1 && !home ? latest : undefined}>
                  <StationBoard stop={STOPS[index]} result={result} arrivedAs={results[index - 1]?.english ?? start} onPlay={(clip) => void play(clip)} />
                </li>
              ))}
              {home && (
                <li ref={latest}>
                  <Homecoming start={start} results={results} />
                </li>
              )}
            </ol>
            {travelling && results.length < STOPS.length && (
              <p className="mt-6 text-lg font-semibold" role="status">
                {queued
                  ? "Many names are travelling right now. Yours will go on in less than a minute…"
                  : `On the way to ${STOPS[results.length].city}…`}
              </p>
            )}
            {error && (
              <div role="alert" className="mt-6">
                <p className="font-semibold text-geru">{error}</p>
                <button type="button" onClick={() => void travel(start, results)} className="mt-3 min-h-12 bg-ink px-5 text-lg font-bold text-paper focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt">
                  Continue the journey
                </button>
              </div>
            )}
            <button type="button" onClick={startAgain} className="mt-8 min-h-12 border-2 border-ink px-5 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt">
              Send another name
            </button>
          </div>
        </main>
      )}
    </div>
  );
}

function Homecoming({ start, results }: { start: string; results: StopResult[] }) {
  const end = results[results.length - 1].english;
  const spellings = distinctSpellings(start, results.map((result) => result.english));
  return (
    <section aria-labelledby="homecoming">
      <h2 id="homecoming" className="font-display text-[clamp(2rem,7vw,3.2rem)] leading-tight text-balance break-words">
        {sameName(start, end) ? `You came home as ${end}` : `You left as ${start}. You came home as ${end}.`}
      </h2>
      <p className="mt-4 text-xl">
        {spellings.length === 1
          ? "Your name kept its spelling at every stop."
          : `One person, ${spellings.length} spellings. A computer that compares letters may see ${spellings.length} people.`}
      </p>
      {spellings.length > 1 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {spellings.map((spelling) => (
            <li key={spelling} className="border-2 border-ink bg-white px-3 py-1.5 text-lg font-semibold">{spelling}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
