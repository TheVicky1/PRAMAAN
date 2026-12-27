"use client";

import { useEffect, useRef, useState } from "react";
import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import { FOCUS, PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { LINK, Notice } from "@/components/participate/ui";
import type { PublicEvent } from "@/lib/events/public-event";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE } from "@/types/pramaan";
import { X_LIMIT, lengthOnX, readyCaptions, shareLinks, type Captions } from "./captions";
import { fileName, saveFile, takePicture, toFile } from "./export";
import { SharePicture } from "./SharePicture";

export function SocialShareKit({ event, holder, link, captions }: {
  event: PublicEvent;
  /** No card id on purpose: nothing here can leak it. */
  holder: BadgeHolder;
  /** The event page. */
  link: string;
  /** Sarvam's captions, when this phone still has them. */
  captions: Captions | null;
}) {
  const [texts, setTexts] = useState(captions ?? readyCaptions(event, holder.languageCode));
  const [written, setWritten] = useState<keyof Captions>("english");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [canShare, setCanShare] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const caption = texts[written];
  const links = shareLinks(caption, link);
  const tooLong = lengthOnX(caption) > X_LIMIT;

  const makeFile = async () => {
    const { canvas } = await takePicture(picture.current!);
    return toFile(canvas, "image/png", fileName([event.name, "badge"], "png"));
  };

  // Made early: phones only open their share sheet straight after a tap.
  useEffect(() => {
    let left = false;
    makeFile().then((made) => {
      if (left) return;
      setFile(made);
      setCanShare(Boolean(navigator.canShare?.({ files: [made], text: "" })));
    }, () => undefined);
    return () => { left = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the picture never changes while this is open
  }, []);

  const copy = async (done: string) => {
    try {
      await navigator.clipboard.writeText(`${caption.trim()}\n${link}`);
      setMessage(done);
    } catch {
      box.current?.select();
      setMessage("Your browser blocked copying. The caption is selected, so copy it from there.");
    }
  };
  const share = async () => {
    setMessage("");
    try {
      await navigator.share({ files: [file!], text: `${caption.trim()}\n${link}` });
    } catch (error) {
      if ((error as Error).name !== "AbortError") setMessage("Your phone could not open sharing. Use one of the buttons below.");
    }
  };
  const download = async () => {
    setFailed(false);
    try {
      saveFile(file ?? (await makeFile()));
      setMessage("Picture saved. Add it to your post.");
    } catch {
      setFailed(true);
    }
  };

  const native = LANGUAGE_BY_CODE[holder.languageCode].nativeName;
  return (
    <section aria-labelledby="share-heading" className="mt-14 border-t-2 border-ink pt-9">
      <h2 id="share-heading" className="font-display text-4xl leading-tight">Tell people you&rsquo;re going</h2>
      <p className="mt-2 max-w-[56ch] text-lg leading-snug">This picture leaves out your QR code and details, so it is safe to post. The link opens the event, not your card.</p>
      <div className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
        <SharePicture ref={picture} event={event} holder={holder} />
        <div className="space-y-5">
          <fieldset>
            <legend className="text-lg font-semibold">Caption in</legend>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {(["english", "native"] as const).map((id) => (
                <label key={id} className="cursor-pointer rounded-lg border-2 border-ink bg-white px-4 py-1.5 text-lg font-semibold hover:bg-cream has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt">
                  <input type="radio" name="caption-language" checked={written === id} onChange={() => { setWritten(id); setMessage(""); }} className="sr-only" />
                  {id === "english" ? "English" : <span lang={htmlLang(holder.languageCode)} className="font-native">{native}</span>}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="caption" className="text-lg font-semibold">Your caption</label>
            <textarea
              ref={box}
              id="caption"
              rows={5}
              lang={written === "native" ? htmlLang(holder.languageCode) : "en"}
              value={caption}
              onChange={(change) => { setTexts({ ...texts, [written]: change.target.value }); setMessage(""); }}
              className={`mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 text-lg leading-normal ${written === "native" ? "font-native" : ""} ${FOCUS}`}
            />
            {tooLong && <p className="mt-1.5 text-lg leading-snug">Too long for X by {lengthOnX(caption) - X_LIMIT} characters.</p>}
          </div>
          {canShare && <button type="button" onClick={share} className={PRIMARY}>Share picture and caption</button>}
          <div className="flex flex-wrap gap-3">
            <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className={SECONDARY}>WhatsApp</a>
            <a href={links.x} target="_blank" rel="noopener noreferrer" className={SECONDARY}>X</a>
            <a href={links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => void copy("Caption copied. Paste it into your LinkedIn post.")} className={SECONDARY}>LinkedIn</a>
          </div>
          <p className="text-lg leading-snug text-ink-soft">These open with the event link. Save the picture first and add it yourself. LinkedIn doesn&rsquo;t take captions, so we copy yours for you to paste.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <button type="button" onClick={download} className={LINK}>Save picture</button>
            <button type="button" onClick={() => void copy("Caption copied.")} className={LINK}>Copy caption</button>
          </div>
          <p role="status" className="text-lg font-medium leading-snug">{message}</p>
          {failed && <Notice>The picture could not be made. Try again, or take a screenshot of it.</Notice>}
        </div>
      </div>
    </section>
  );
}
