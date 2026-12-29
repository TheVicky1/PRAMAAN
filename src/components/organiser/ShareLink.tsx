"use client";

import { useRef, useState } from "react";
import { QrCode, qrPng } from "@/components/app/QrCode";
import { FOCUS, PRIMARY } from "./ui";

export function ShareLink({ link, eventName }: { link: string; eventName: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied.");
    } catch {
      inputRef.current?.select();
      setMessage("Your browser blocked copying. The link is selected, so copy it from there.");
    }
  }

  function download() {
    const anchor = document.createElement("a");
    anchor.href = qrPng(link);
    anchor.download = `${eventName.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "event"}-qr.png`;
    anchor.click();
  }

  return (
    <section aria-labelledby="share-heading" className="hand-drawn grid content-center items-center gap-6 bg-signal p-6 sm:grid-cols-[1fr_auto] sm:gap-10 sm:p-8">
      <div className="min-w-0">
        <h2 id="share-heading" className="font-display text-3xl leading-tight lg:text-4xl">Share this link</h2>
        <p className="mt-1.5 max-w-[52ch] text-lg leading-snug">Anyone with it can make a badge for this event by speaking. They don&rsquo;t need an account.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <input ref={inputRef} readOnly value={link} aria-label="Participant link" onFocus={(event) => event.target.select()} className={`min-w-0 grow basis-64 rounded-lg border-2 border-ink bg-white px-3.5 py-2 text-lg ${FOCUS}`} />
          <button type="button" onClick={copy} className={PRIMARY}>Copy link</button>
        </div>
        <p role="status" className="mt-2 min-h-6 font-medium">{message}</p>
      </div>
      <div className="flex flex-col items-center gap-2.5">
        <QrCode value={link} label={`QR code for the ${eventName} badge link`} className="size-44 rounded-lg lg:size-60 border-2 border-ink" />
        <button type="button" onClick={download} className={`rounded-sm font-semibold underline underline-offset-4 ${FOCUS}`}>Download QR code</button>
      </div>
    </section>
  );
}
