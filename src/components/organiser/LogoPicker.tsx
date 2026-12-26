"use client";

import { useState, type ChangeEvent } from "react";
import { MAX_LOGO_DATA_URL_LENGTH } from "@/lib/events/limits";
import { FOCUS, SECONDARY, TextField } from "./ui";

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_FILE_BYTES = 15 * 1024 * 1024;

/** Shrinks an image until it is small enough to be saved with the event. */
async function shrink(file: File): Promise<string | null> {
  const image = await createImageBitmap(file);
  try {
    for (const size of [256, 192, 128, 96]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      // Browsers that can't write WebP return a PNG here, which is also accepted.
      const url = canvas.toDataURL("image/webp", 0.9);
      if (url.length <= MAX_LOGO_DATA_URL_LENGTH) return url;
    }
    return null;
  } finally {
    image.close();
  }
}

export function LogoPicker({ value, onChange }: { value: string; onChange: (logo: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const uploaded = value.startsWith("data:");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still counts as a change.
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (!TYPES.includes(file.type)) return setError("Choose a PNG, JPEG or WebP image.");
    if (file.size > MAX_FILE_BYTES) return setError("This image is over 15 MB. Choose a smaller one.");
    try {
      const logo = await shrink(file);
      if (logo) onChange(logo);
      else setError("This image is too detailed for a logo. Try a simpler one.");
    } catch {
      setError("This file could not be read as an image. Try another one.");
    }
  }

  return (
    <fieldset>
      <legend className="text-lg font-semibold">Logo (optional)</legend>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className={`${SECONDARY} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt`}>
          {uploaded ? "Change image" : "Upload image"}
          <input type="file" accept={TYPES.join(",")} onChange={choose} className="sr-only" />
        </label>
        {uploaded && (
          <button type="button" onClick={() => onChange("")} className={`rounded-sm text-lg font-semibold underline underline-offset-4 ${FOCUS}`}>
            Remove logo
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 font-medium text-geru">{error}</p>}
      {!uploaded && (
        <div className="mt-4">
          <TextField id="logo-url" type="url" label="Or paste its web address" placeholder="https://" pattern="https?://.+" title="A web address starting with https://" maxLength={500} value={value} onChange={(event) => onChange(event.target.value)} />
        </div>
      )}
    </fieldset>
  );
}
