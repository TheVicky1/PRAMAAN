"use client";

import { useState } from "react";
import { PRIMARY, TextField } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import { Heading } from "./Heading";

/** Before the event or after it. The answer decides if there is a story to tell. */
export function WhenStep({ eventName, askName, name, busy, problem, onName, onGoing, onBeen, onKeep = null }: {
  eventName: string;
  /** Someone with a badge never has to type their name. */
  askName: boolean;
  name: string;
  busy: boolean;
  problem: string | null;
  onName: (name: string) => void;
  onGoing: () => void;
  onBeen: () => void;
  /** Goes on with the post from before, for someone who came back to this question. */
  onKeep?: (() => void) | null;
}) {
  const [naming, setNaming] = useState(false);
  const card = "hand-drawn flex h-full w-full flex-col justify-center cursor-pointer bg-white p-6 text-left lg:p-12 hover:bg-cream focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-cobalt disabled:opacity-60 sm:p-8";
  return (
    <section className="flex grow flex-col justify-center">
      <Heading>{naming ? "What’s your name?" : `Have you been to ${eventName} yet?`}</Heading>
      {naming ? (
        <form className="mt-8 max-w-md space-y-5" onSubmit={(submit) => { submit.preventDefault(); if (name.trim() && !busy) onGoing(); }}>
          <TextField id="going-name" label="Your name" hint="It goes on the picture, in both scripts." autoComplete="name" maxLength={80} disabled={busy} value={name} onChange={(change) => onName(change.target.value)} />
          <button type="submit" disabled={busy || !name.trim()} className={PRIMARY}>{busy ? "Making your post…" : "Make my post"}</button>
        </form>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 sm:gap-7 lg:mt-8 lg:min-h-80">
          <button type="button" disabled={busy} onClick={onBeen} className={card}>
            <span className="block font-display text-3xl leading-tight lg:text-5xl">Yes, I was there</span>
            <span className="mt-2 block text-xl leading-snug">Talk for 20 seconds and get a finished post.</span>
          </button>
          <button type="button" disabled={busy} onClick={() => (askName ? setNaming(true) : onGoing())} className={card}>
            <span className="block font-display text-3xl leading-tight lg:text-5xl">No, I’m going</span>
            <span className="mt-2 block text-xl leading-snug">Tell people you’ll be there. It’s ready in one tap.</span>
          </button>
        </div>
      )}
      {onKeep && !naming && <button type="button" onClick={onKeep} className={`mt-6 self-start ${PRIMARY}`}>Keep the post I have</button>}
      {problem && <div className="mt-6"><Notice>{problem}</Notice></div>}
    </section>
  );
}
