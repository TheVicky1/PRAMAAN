"use client";

import { useEffect, useRef, useState } from "react";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";

function Ask({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  // showModal keeps the keyboard inside the box and closes it on Escape.
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={box}
      // The browser tells this a moment late. By then React may have opened the box again.
      onClose={() => { if (!box.current?.open) onNo(); }} aria-labelledby="new-post-heading" aria-describedby="new-post-text"
      onClick={(tap) => { if (tap.target === box.current) onNo(); }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border-[3px] border-ink bg-paper p-6 text-ink backdrop:bg-ink/70 sm:p-8"
    >
      <h2 id="new-post-heading" className="font-display text-3xl leading-tight">Start a new post?</h2>
      <p id="new-post-text" className="mt-2 text-xl leading-snug">What you said and the post you have now will be deleted. This can’t be undone.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" autoFocus onClick={onNo} className={PRIMARY}>Keep this post</button>
        <button type="button" onClick={onYes} className={SECONDARY}>Delete it and start new</button>
      </div>
    </dialog>
  );
}

/** Throws the post away, so it always asks first. */
export function NewPost({ onNew, className }: { onNew: () => void; className: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className={className}>New post</button>
      {asking && <Ask onNo={() => setAsking(false)} onYes={() => { setAsking(false); onNew(); }} />}
    </>
  );
}
