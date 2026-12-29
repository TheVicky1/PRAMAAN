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

const MAX_PARTNER_LOGOS = 6;

export function LogoPicker({
  value,
  onChange,
  partnerLogos = [],
  onPartnerLogosChange,
}: {
  value: string;
  onChange: (logo: string) => void;
  partnerLogos?: string[];
  onPartnerLogosChange?: (logos: string[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const uploaded = value.startsWith("data:");

  async function processFile(file: File): Promise<string | null> {
    if (!TYPES.includes(file.type)) {
      setError("Choose a PNG, JPEG or WebP image.");
      return null;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("This image is over 15 MB. Choose a smaller one.");
      return null;
    }
    try {
      const logo = await shrink(file);
      if (!logo) {
        setError("This image is too detailed for a logo. Try a simpler one.");
        return null;
      }
      return logo;
    } catch {
      setError("This file could not be read as an image. Try another one.");
      return null;
    }
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still counts as a change.
    event.target.value = "";
    if (!file) return;
    setError(null);
    const logo = await processFile(file);
    if (logo) onChange(logo);
  }

  async function choosePartners(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || !onPartnerLogosChange) return;
    setError(null);
    const remaining = MAX_PARTNER_LOGOS - partnerLogos.length;
    if (remaining <= 0) {
      setError(`You can add up to ${MAX_PARTNER_LOGOS} partner logos.`);
      return;
    }
    const added: string[] = [];
    for (const file of files.slice(0, remaining)) {
      const shrunk = await processFile(file);
      if (shrunk) added.push(shrunk);
    }
    if (added.length > 0) onPartnerLogosChange([...partnerLogos, ...added]);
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

      {onPartnerLogosChange && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-base font-semibold">Partner &amp; sponsor logos (optional)</p>
          <p className="text-sm text-ink-soft">Add up to {MAX_PARTNER_LOGOS} extra logos and drag them anywhere on the badge.</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {partnerLogos.length < MAX_PARTNER_LOGOS && (
              <label className={`${SECONDARY} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt`}>
                + Add partner logo
                <input type="file" accept={TYPES.join(",")} multiple onChange={choosePartners} className="sr-only" />
              </label>
            )}
            {partnerLogos.length > 0 && (
              <button
                type="button"
                onClick={() => onPartnerLogosChange([])}
                className={`rounded-sm text-base font-semibold underline underline-offset-4 ${FOCUS}`}
              >
                Clear partners
              </button>
            )}
          </div>
          {partnerLogos.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2.5">
              {partnerLogos.map((src, index) => (
                <li key={index} className="relative flex items-center rounded-lg border-2 border-ink bg-white p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Partner logo ${index + 1}`} className="size-10 object-contain" />
                  <button
                    type="button"
                    aria-label={`Remove partner logo ${index + 1}`}
                    onClick={() => onPartnerLogosChange(partnerLogos.filter((_, i) => i !== index))}
                    className={`-mr-2 -mt-8 ml-1 grid size-6 place-items-center rounded-full border border-ink bg-ink text-xs font-bold text-white hover:bg-geru ${FOCUS}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}
