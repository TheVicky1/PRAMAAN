"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { SiteHeader } from "@/components/app/SiteHeader";
import { backFrom } from "@/components/app/back";
import { BackBar } from "@/components/app/BackBar";
import { PAGE } from "@/components/app/page-width";
import { journeyLink } from "@/components/app/platform-links";
import { useMe } from "@/components/app/me";
import { MAX_NAME_LENGTH, cleanName } from "@/lib/yatra/names";
import { SAVED_NAMES, clipUrl, loadSaved, savedPath, type SavedJourney } from "@/lib/yatra/saved";
import { HOME, STOPS, type StopResult } from "@/lib/yatra/stops";
import { Homecoming } from "./Homecoming";
import { RouteMap } from "./RouteMap";
import { StationBoard } from "./StationBoard";

/** A silent clip. Phones only allow sound that starts from a tap. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
const LONGEST_CLIP_MS = 7000;
const QUIET_STOP_MS = 1500;
/** Past this a station counts as not answering, so nobody waits forever. */
const STOP_TIMEOUT_MS = 40_000;
/** The shared limit resets every minute, so a longer wait is another limit. */
const LONGEST_QUEUE_S = 60;
const MAX_QUEUES = 5;

/** Time to see the train leave, since a saved stop is ready at once. */
const SAVED_GAP_MS = 700;
const RECORDED = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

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
  const me = useMe();
  /** Null until something is typed. Until then the field holds the name on their badge. */
  const [typed, setTyped] = useState<string | null>(null);
  const draft = typed ?? (me && cleanName(me.fullNameEn)) ?? "";
  const [start, setStart] = useState<string | null>(null);
  const [results, setResults] = useState<StopResult[]>([]);
  const [travelling, setTravelling] = useState(false);
  const [queued, setQueued] = useState(false);
  /** Set when this journey is a recording and not a live one. */
  const [saved, setSaved] = useState<SavedJourney | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  /** Goes up when a journey is replaced, so an old one stops by itself. */
  const journey = useRef(0);
  const latest = useRef<HTMLLIElement>(null);
  const arrival = useRef<HTMLDivElement>(null);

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
    const behavior = calm ? "auto" : "smooth";
    if (home) arrival.current?.scrollIntoView({ block: "start", behavior });
    else latest.current?.scrollIntoView({ block: "center", behavior });
  }, [results.length, home]);

  /** Resolves when the clip ends, fails, is replaced, or takes too long. */
  function play(audioBase64: string): Promise<void> {
    const player = audio.current;
    if (!player) return Promise.resolve();
    player.pause();
    player.src = clipUrl(audioBase64);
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
      const path = savedPath(from);
      const recording = path
        ? await loadSaved(path).catch(() => {
            throw new StopError("This saved journey did not load. Check your internet and continue.");
          })
        : null;
      if (!current()) return;
      setSaved(recording);
      const load = () => {
        const index = visited.length;
        const next = STOPS[index];
        if (!next) return null;
        if (recording) return wait(SAVED_GAP_MS).then(() => recording.stops[index]);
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
    setSaved(null);
    void travel(name, []);
  }

  // The landing page links straight to one of our made-up names.
  useEffect(() => {
    const name = SAVED_NAMES.find((one) => journeyLink(one).endsWith(window.location.hash) && window.location.hash);
    if (name) depart(name);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);

  function startAgain() {
    journey.current += 1;
    audio.current?.pause();
    setStart(null);
    setResults([]);
    setError(null);
    setTravelling(false);
    setTyped("");
  }

  return (
    <div className="app-screen flex min-h-dvh flex-col bg-paper font-brand text-ink">
      <SiteHeader />
      <div className={`pt-2 sm:pt-3 ${PAGE}`}><BackBar back={backFrom("/yatra")} /></div>

      {start === null ? (
        <main className={`grid grow items-center gap-10 pb-24 pt-4 md:pb-10 lg:grid-cols-[1.2fr_1fr] ${PAGE}`}>
          <div>
            <h1 className="font-display text-[clamp(2.4rem,8vw,4.2rem)] leading-[1.05] text-balance">What happens to your name on the way?</h1>
            <p className="mt-4 max-w-[34ch] text-xl text-ink-soft">
              Others will write it in six scripts, one after another. Will it come home as you?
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
                  onChange={(event) => setTyped(event.target.value)}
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
            <p className="mt-6 font-semibold">Or watch a saved journey of a made-up name:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SAVED_NAMES.map((name) => (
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
        <main className={`grid grow gap-8 pb-24 pt-4 md:pb-10 lg:grid-cols-[1fr_1.4fr] ${PAGE}`}>
          <h1 className="sr-only">The journey of {start}</h1>
          <div className="mx-auto w-full max-w-[13rem] lg:sticky lg:top-8 lg:max-w-sm lg:self-start">
            <RouteMap reached={results.length} home={home} />
          </div>
          <div className="min-w-0">
            <p className="text-lg text-ink-soft">Left {HOME.city} as</p>
            <p className="text-3xl font-bold break-words">{start}</p>
            {saved && (
              <p className="mt-2 text-ink-soft">
                A saved journey of a made-up name, recorded on {RECORDED.format(new Date(saved.recordedOn))} with Sarvam&apos;s latest TTS model.
              </p>
            )}
            <ol className="mt-6 space-y-8 border-l-4 border-dashed border-ink/30 pl-5" aria-live="polite">
              {results.map((result, index) => (
                <li key={STOPS[index].id} ref={index === results.length - 1 ? latest : undefined}>
                  <StationBoard stop={STOPS[index]} result={result} arrivedAs={results[index - 1]?.english ?? start} onPlay={(clip) => void play(clip)} />
                </li>
              ))}
            </ol>
            {home && (
              <div ref={arrival} className="scroll-mt-6 pt-10">
                <Homecoming start={start} results={results} hasOwner={savedPath(start) === null} />
              </div>
            )}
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
