"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SECONDARY } from "@/components/organiser/ui";
import type { Platform, Voice } from "@/lib/post/posts";
import type { LanguageCode } from "@/types/pramaan";
import { PLATFORM } from "./platforms";
import { PostFrame } from "./PostFrame";

/**
 * The whole post in one look, before it is sent: the caption to its end and the
 * picture uncut. The page itself shows the caption folded and, on a laptop, only
 * the top of the picture.
 */
export function PostPreview({ platform, name, caption, voice, language, link, onClose, children }: {
  platform: Platform;
  name: string;
  caption: string;
  voice: Voice;
  language: LanguageCode;
  link: string | null;
  onClose: () => void;
  /** The picture or the video. */
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  // showModal keeps the keyboard inside the box and closes it on Escape.
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const { name: site, width, height } = PLATFORM[platform];
  return (
    <dialog
      ref={box}
      // The browser tells this a moment late. By then React may have opened the box again.
      onClose={() => { if (!box.current?.open) onClose(); }} aria-labelledby="preview-heading"
      // A tap on the dark part around the box lands on the dialog itself.
      onClick={(tap) => { if (tap.target === box.current) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border-[3px] border-ink bg-cream p-4 text-ink backdrop:bg-ink/70 sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="preview-heading" className="font-display text-2xl leading-tight">How it will look on {site}</h2>
        <button type="button" onClick={onClose} className={SECONDARY}>Close</button>
      </div>
      {/* Narrow enough that a tall picture still fits on the screen with its caption. */}
      <div className="mx-auto" style={{ maxWidth: `max(14rem, calc((100dvh - 24rem) * ${(width / height).toFixed(3)}))` }}>
        <PostFrame platform={platform} name={name} caption={caption} voice={voice} language={language} link={link} whole>
          {children}
        </PostFrame>
      </div>
    </dialog>
  );
}

/** The finished video, playing round and round as it does in a feed. */
export function Clip({ file }: { file: File }) {
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(file);
    setAddress(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return address ? <video src={address} autoPlay loop muted playsInline controls aria-label="Your video" className="block w-full" /> : null;
}
