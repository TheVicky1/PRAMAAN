"use client";

import { useEffect, useRef, useState } from "react";
import { NextStep } from "@/components/app/NextStep";
import { SCOREBOARD } from "@/components/app/platform-links";
import { FOCUS, PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { LINK } from "@/components/participate/ui";

export function DoneStep({ path, onAnother }: { path: string; onAnother: () => void }) {
  const box = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState("");
  // This screen only opens in the browser, after a reply.
  const link = `${window.location.origin}${path}`;
  const canShare = typeof navigator.share === "function";

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied. Paste it somewhere you will find it.");
    } catch {
      box.current?.select();
      setMessage("Your browser blocked copying. The link is selected, so copy it from there.");
    }
  };
  // Closing the share menu also counts as an error. There is nothing to say about it.
  const share = () => navigator.share({ title: "My Agnipariksha link", url: link }).catch(() => undefined);

  return (
    <div className="fill grid content-start gap-x-14 gap-y-6 lg:grid-cols-2">
      <div className="space-y-6">
      <div>
        <h1 ref={heading} tabIndex={-1} className="font-display text-[clamp(2.25rem,9vw,3.5rem)] leading-tight outline-none">Thank you. Now save your link</h1>
        <p className="mt-3 text-xl leading-snug">
          We still have to make the voice clips. Open this link later, listen, and tell us if it got them right. We can&rsquo;t send the link to you again.
        </p>
      </div>
      <section aria-label="Your private link" className="hand-drawn bg-signal p-6">
        <input ref={box} readOnly value={link} aria-label="Your private link" onFocus={(event) => event.target.select()} className={`w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2 text-lg ${FOCUS}`} />
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={copy} className={PRIMARY}>Copy link</button>
          {canShare && <button type="button" onClick={share} className={SECONDARY}>Send it to myself</button>}
        </div>
        <p role="status" className="mt-2 min-h-6 font-medium">{message}</p>
        <p>Keep it private. Anyone who has it can see your names.</p>
      </section>
      </div>
      <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <a href={path} target="_blank" rel="noopener noreferrer" className={LINK}>Open my link</a>
        <button type="button" onClick={onAnother} className={LINK}>Add another person</button>
      </div>
      <p className="text-lg text-ink-soft">Save the link before you add another person. It will leave this screen.</p>
      <NextStep
        title="How did other names do?"
        text="See how often AI hears, reads, writes and says Indian names right. Copy your link first."
        go={{ href: SCOREBOARD, label: "See the scores" }}
      />
      </div>
    </div>
  );
}
