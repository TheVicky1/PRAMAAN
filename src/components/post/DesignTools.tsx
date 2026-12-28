"use client";

import { useRef, useState } from "react";
import { FOCUS, SECONDARY } from "@/components/organiser/ui";
import { LINK } from "@/components/participate/ui";
import { FONTS, STICKERS, TEMPLATES, backgroundOf, sizeRange, switchTemplate, type Design, type FontId, type Layer, type LayerChange, type PictureFacts } from "./design";
import { readPhoto } from "./photo";
import { FONT_STYLE, Picture } from "./Picture";
import type { Platform } from "@/lib/post/posts";
import { PLATFORM } from "./platforms";

const COLOURS = [
  ["#ffffff", "White"], ["#fff4d9", "Cream"], ["#ffc72c", "Yellow"], ["#f28fb0", "Pink"], ["#b93a20", "Red"],
  ["#0b6f67", "Green"], ["#2f44e0", "Blue"], ["#1b1642", "Dark blue"],
] as const;

const CHIP = "cursor-pointer rounded-lg border-2 border-ink bg-white px-3.5 py-1.5 text-lg font-semibold hover:bg-cream has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt";

export function Chips<T extends string>({ legend, name, options, value, onChange }: {
  legend: string;
  name: string;
  options: readonly { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {options.map(({ id, label }) => (
          <label key={id} className={CHIP}>
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Colours({ legend, value, extra, onChange }: {
  legend: string;
  value: string;
  /** The event's own colours come first. */
  extra: string[];
  onChange: (colour: string) => void;
}) {
  const own = [...new Set(extra.map((colour) => colour.toLowerCase()))].map((colour, index) => [colour, `Event colour ${index + 1}`] as const);
  const all = [...own, ...COLOURS.filter(([colour]) => !own.some(([mine]) => mine === colour))];
  return (
    <div role="group" aria-label={legend}>
      <p className="text-lg font-semibold">{legend}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        {all.map(([colour, name]) => (
          <button
            key={colour}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={value.toLowerCase() === colour}
            onClick={() => onChange(colour)}
            className={`size-10 rounded-full border-2 border-ink aria-pressed:ring-3 aria-pressed:ring-cobalt aria-pressed:ring-offset-2 aria-pressed:ring-offset-paper ${FOCUS}`}
            style={{ background: colour }}
          />
        ))}
        <label className="flex items-center gap-2 text-lg font-medium">
          <input type="color" value={value} onChange={(change) => onChange(change.target.value)} className={`h-10 w-12 cursor-pointer rounded-lg border-2 border-ink bg-white p-0.5 ${FOCUS}`} />
          Any colour
        </label>
      </div>
    </div>
  );
}

const THUMB = 88;

export function DesignTools({ design, facts, platform, layer, canUndo, hasBadge, onDesign, onLayer, onRemove, onAdd, onUndo, onReset }: {
  design: Design;
  facts: PictureFacts;
  platform: Platform;
  /** The part that is picked, if any. */
  layer: Layer | null;
  canUndo: boolean;
  /** Only an approved badge may be on a picture. */
  hasBadge: boolean;
  onDesign: (next: Design, group?: string) => void;
  onLayer: (layer: Layer, change: LayerChange, group?: string) => void;
  onRemove: (id: string) => void;
  onAdd: (words: string, sticker: boolean) => void;
  onUndo: () => void;
  onReset: () => void;
}) {
  const chooser = useRef<HTMLInputElement>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const { primaryColor, accentColor } = facts.event.themeConfig;
  const { width } = PLATFORM.linkedin;

  const addPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoFailed(false);
    try {
      const photo = await readPhoto(file);
      onDesign({ ...design, photo });
    } catch {
      setPhotoFailed(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* First, so on a phone it is right under the picture. */}
      {layer ? (
        <section aria-label={`Change ${layer.name}`} className="space-y-5 rounded-xl border-2 border-ink bg-white p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="min-w-0 truncate font-display text-2xl">{layer.name}</h3>
            <button type="button" onClick={() => onRemove(layer.id)} className={LINK}>Remove</button>
          </div>
          {layer.kind === "text" && (
            <div>
              <label htmlFor="layer-text" className="text-lg font-semibold">Words</label>
              <textarea
                id="layer-text"
                rows={2}
                maxLength={200}
                value={layer.text}
                onChange={(change) => onLayer(layer, { text: change.target.value }, `text-${layer.id}`)}
                className={`mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2 text-lg font-native ${FOCUS}`}
              />
            </div>
          )}
          <div>
            <label htmlFor="layer-size" className="text-lg font-semibold">Size</label>
            <input
              id="layer-size"
              type="range"
              min={sizeRange(layer.kind)[0]}
              max={sizeRange(layer.kind)[1]}
              step={0.5}
              value={layer.size}
              onChange={(change) => onLayer(layer, { size: Number(change.target.value) }, `size-${layer.id}`)}
              className={`mt-2 block w-full accent-cobalt ${FOCUS}`}
            />
          </div>
          {layer.kind === "text" && (
            <>
              <Chips
                legend="Letters"
                name="font"
                options={(Object.keys(FONTS) as FontId[]).map((id) => ({ id, label: <span style={FONT_STYLE[id]}>{FONTS[id]}</span> }))}
                value={layer.font}
                onChange={(font) => onLayer(layer, { font })}
              />
              <Colours legend="Text colour" value={layer.color} extra={[primaryColor, accentColor]} onChange={(color) => onLayer(layer, { color }, `color-${layer.id}`)} />
            </>
          )}
        </section>
      ) : (
        <p className="text-lg leading-snug">Tap any part of the picture to move it or change it.</p>
      )}

      <fieldset>
        <legend className="text-lg font-semibold">Design</legend>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-3">
          {TEMPLATES.filter(({ id }) => id !== "badge" || hasBadge).map(({ id, name }) => (
            <label key={id} className="cursor-pointer text-center font-medium leading-tight">
              <input type="radio" name="template" checked={design.template === id} onChange={() => onDesign(switchTemplate(design, id))} className="peer sr-only" />
              <span
                aria-hidden="true"
                className="mx-auto mb-1.5 block overflow-hidden rounded-md outline-2 outline-ink peer-checked:outline-4 peer-checked:outline-offset-2 peer-checked:outline-cobalt peer-focus-visible:outline-4 peer-focus-visible:outline-offset-4"
                style={{ width: THUMB * 0.8, height: THUMB }}
                inert
              >
                <span className="block origin-top-left" style={{ width, transform: `scale(${(THUMB * 0.8) / width})` }}>
                  <Picture design={switchTemplate({ ...design, changes: {}, added: [] }, id)} facts={facts} platform="linkedin" />
                </span>
              </span>
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => onAdd("Your text", false)} className={SECONDARY}>Add text</button>
        <button type="button" onClick={() => chooser.current?.click()} className={SECONDARY}>{design.photo ? "Change photo" : "Add your photo"}</button>
        <input ref={chooser} type="file" accept="image/*" aria-label="Your photo" className="hidden" onChange={(change) => { void addPhoto(change.target.files?.[0]); change.target.value = ""; }} />
        <button type="button" onClick={onUndo} disabled={!canUndo} className={`${SECONDARY} disabled:cursor-default!`}>Undo</button>
        <button type="button" onClick={onReset} className={LINK}>Reset the picture</button>
      </div>
      {photoFailed && <p role="alert" className="text-lg leading-snug">This photo could not be opened. Try a JPG or PNG.</p>}
      <p className="text-ink-soft">Your photo stays on this device. We never upload it.</p>

      <Colours legend="Background" value={backgroundOf(design, facts.event)} extra={[primaryColor, accentColor]} onChange={(background) => onDesign({ ...design, background }, "background")} />

      <div role="group" aria-label="Stickers">
        <p className="text-lg font-semibold">Stickers</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {STICKERS.map((words) => (
            <button key={words} type="button" onClick={() => onAdd(words, true)} className={`rounded-lg border-2 border-ink bg-white px-3 py-1.5 font-display text-lg hover:bg-cream ${FOCUS}`}>{words}</button>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status">{`${PLATFORM[platform].name} picture, ${PLATFORM[platform].width} by ${PLATFORM[platform].height}`}</p>
    </div>
  );
}
