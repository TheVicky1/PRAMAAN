"use client";

import { useState } from "react";
import { NextStep } from "@/components/app/NextStep";
import { FIRST_BADGE } from "@/components/app/platform-links";
import { useMe } from "@/components/app/me";
import { sameName } from "@/lib/agnipariksha/match";
import type { YatraAnswer } from "@/lib/yatra/answers";
import { changedStops, distinctSpellings } from "@/lib/yatra/names";
import { STOPS, type StopId, type StopResult } from "@/lib/yatra/stops";
import { OnePersonBadge } from "./OnePersonBadge";

const NEVER = "never";
const CHOICE =
  "flex min-h-12 cursor-pointer items-center gap-3 border-2 border-ink bg-white px-4 py-2 has-checked:bg-signal has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cobalt";
const MAIN_BUTTON =
  "min-h-12 bg-ink px-5 text-lg font-bold text-paper hover:bg-night focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:opacity-60";

interface Props {
  start: string;
  results: StopResult[];
  /** False for our made-up names: nobody can say if they are right. */
  hasOwner: boolean;
}

export function Homecoming({ start, results, hasOwner }: Props) {
  const spelled = results.map((result) => result.english);
  const end = spelled[spelled.length - 1];
  const me = useMe();
  const spellings = distinctSpellings(start, spelled);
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
      {hasOwner ? (
        <OwnerCheck start={start} spelled={spelled} spellings={spellings} />
      ) : (
        <>
          <ul className="mt-4 flex flex-wrap gap-2">
            {spellings.map((spelling) => (
              <li key={spelling} className="border-2 border-ink bg-white px-3 py-1.5 text-lg font-semibold">{spelling}</li>
            ))}
          </ul>
          <p className="mt-4 text-xl font-semibold">That was a made-up name. Now send your own.</p>
        </>
      )}
      <div className="mt-10">
        <NextStep
          title="Keep your name in one piece"
          text="Say it once in your own language. You check it in English and in your script before it goes on your badge."
          go={me ? { href: `/participate/${me.eventId}`, label: "See your badge" } : { href: FIRST_BADGE, label: "Get your badge" }}
        />
      </div>
    </section>
  );
}

/** Only the owner can say where a name broke and which spellings are theirs. */
function OwnerCheck({ start, spelled, spellings }: { start: string; spelled: string[]; spellings: string[] }) {
  const changed = changedStops(start, spelled);
  const unchanged = spellings.length === 1;
  const [brokeAt, setBrokeAt] = useState<StopId | typeof NEVER | null>(unchanged ? NEVER : null);
  const [mine, setMine] = useState<string[]>([]);
  const [settled, setSettled] = useState(unchanged);
  // Once counted, the answers are locked so one journey is never counted twice.
  const [counted, setCounted] = useState(false);

  if (settled) {
    const alsoWritten = spellings.filter((spelling) => mine.includes(spelling));
    return (
      <div className="mt-8">
        <OnePersonBadge name={start} alsoWritten={alsoWritten} />
        <CountMe
          onCounted={() => setCounted(true)}
          answer={{
            spellings: spellings.length,
            ownSpellings: 1 + alsoWritten.length,
            changedAt: changed.map((index) => STOPS[index].id),
            brokeAt: brokeAt === NEVER ? null : brokeAt,
          }}
        />
        {!unchanged && !counted && (
          <button type="button" onClick={() => setSettled(false)} className="mt-4 min-h-11 font-semibold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-cobalt">
            Change my answers
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      className="mt-8 space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        setSettled(true);
      }}
    >
      <fieldset>
        <legend className="text-2xl font-bold">Where did it stop being your name?</legend>
        <div className="mt-3 grid gap-2">
          {changed.map((index) => (
            <label key={STOPS[index].id} className={CHOICE}>
              <input type="radio" name="broke-at" className="size-5 accent-ink" checked={brokeAt === STOPS[index].id} onChange={() => setBrokeAt(STOPS[index].id)} />
              <span className="min-w-0 break-words"><b>{STOPS[index].city}</b>: {spelled[index]}</span>
            </label>
          ))}
          <label className={CHOICE}>
            <input type="radio" name="broke-at" className="size-5 accent-ink" checked={brokeAt === NEVER} onChange={() => setBrokeAt(NEVER)} />
            <span>It was my name all the way</span>
          </label>
        </div>
      </fieldset>
      {brokeAt !== null && (
        <>
          <fieldset>
            <legend className="text-2xl font-bold">Which of these do you really use?</legend>
            <p className="mt-1 text-ink-soft">For example on an old certificate or a bank account. You can leave them all empty.</p>
            <div className="mt-3 grid gap-2">
              {spellings.slice(1).map((spelling) => (
                <label key={spelling} className={CHOICE}>
                  <input
                    type="checkbox"
                    className="size-5 accent-ink"
                    checked={mine.includes(spelling)}
                    onChange={(event) =>
                      setMine(event.target.checked ? [...mine, spelling] : mine.filter((kept) => kept !== spelling))
                    }
                  />
                  <span className="min-w-0 font-semibold break-words">{spelling}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className={MAIN_BUTTON}>Bring me back as one person</button>
        </>
      )}
    </form>
  );
}

function CountMe({ answer, onCounted }: { answer: YatraAnswer; onCounted: () => void }) {
  const [state, setState] = useState<"ask" | "saving" | "saved" | "failed">("ask");

  async function send() {
    setState("saving");
    const saved = await fetch("/api/yatra/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answer),
      signal: AbortSignal.timeout(15_000),
    }).then((response) => response.ok, () => false);
    setState(saved ? "saved" : "failed");
    if (saved) onCounted();
  }

  if (state === "saved") {
    return <p role="status" className="mt-6 text-lg font-semibold">Added. Thank you for helping us test names.</p>;
  }
  return (
    <div className="mt-6">
      <p className="text-lg">Help us find where names break. We save only your answers and the number of spellings, never your name.</p>
      <button type="button" onClick={() => void send()} disabled={state === "saving"} className={`${MAIN_BUTTON} mt-3`}>
        {state === "saving" ? "Adding…" : "Add my answer to the count"}
      </button>
      {state === "failed" && <p role="alert" className="mt-2 font-semibold text-geru">Your answer was not saved. Please try again.</p>}
    </div>
  );
}
