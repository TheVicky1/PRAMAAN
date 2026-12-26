"use client";

import { useState } from "react";
import { callJudge, messageOf } from "./judge-api";

const MAX_SIDE = 2000;

/** Phone photos can be over 5 MB or HEIC, so send a smaller JPEG. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/jpeg", 0.9)
  );
}

/** Read test: the volunteer photographs their printed letter. */
export function LetterCheck({ token, done }: { token: string; done: boolean }) {
  const [state, setState] = useState<"idle" | "sending" | "done">(done ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  /** Kept only in this tab, for "I can see every name". */
  const [unclear, setUnclear] = useState<Blob | null>(null);

  async function send(photo: Blob, acceptMissing: boolean) {
    setState("sending");
    setError(null);
    const form = new FormData();
    form.append("photo", photo, "letter.jpg");
    if (acceptMissing) form.append("acceptMissing", "true");
    try {
      await callJudge(token, "read", { form });
      setState("done");
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "ALREADY_DONE") {
        setState("done");
        return;
      }
      setUnclear(code === "UNREADABLE" && !acceptMissing ? photo : null);
      setError(messageOf(e));
      setState("idle");
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    // Set before shrinking, so a second photo cannot start a second paid check.
    setState("sending");
    setError(null);
    setUnclear(null);
    let photo: Blob;
    try {
      photo = await shrink(file);
    } catch {
      setError("This photo could not be opened. Please take a new one.");
      setState("idle");
      return;
    }
    await send(photo, false);
  }

  return (
    <section className="mt-10 border-t-2 border-[#d9deea] pt-6">
      <h2 className="text-xl font-bold">One more test: can it read your names?</h2>
      {state === "done" ? (
        <p className="mt-3 text-lg">Your letter is checked. Thank you!</p>
      ) : (
        <>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-lg">
            <li>
              <a
                href={`/agnipariksha/letter?t=${encodeURIComponent(token)}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline underline-offset-4"
              >
                Open your letter
              </a>{" "}
              and print it, or show it on another screen.
            </li>
            <li>Take a photo with every name in it. We do not keep the photo.</li>
          </ol>
          <label
            className={`mt-5 inline-flex min-h-14 cursor-pointer items-center rounded-full bg-[#1b1642] px-7 text-lg font-semibold text-white focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-[#2f44e0] hover:bg-[#2f44e0] ${
              state === "sending" ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {state === "sending" ? "Reading your letter…" : "Add the photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={state === "sending"}
              onChange={(event) => {
                void pick(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {error && (
            <p role="alert" className="mt-4 font-medium text-[#b93a20]">
              {error}
            </p>
          )}
          {unclear && state === "idle" && (
            <button
              type="button"
              onClick={() => send(unclear, true)}
              className="mt-2 min-h-12 text-lg font-semibold underline underline-offset-4"
            >
              Every name is clear in my photo, send it anyway
            </button>
          )}
        </>
      )}
    </section>
  );
}
