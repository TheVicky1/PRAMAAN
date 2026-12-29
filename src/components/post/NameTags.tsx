"use client";

import { Check, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FOCUS } from "@/components/organiser/ui";
import { htmlLang } from "@/lib/languages";
import { NAME_LIMIT, type SpokenName } from "@/lib/post/names";
import type { LanguageCode } from "@/types/pramaan";

/** The names in the story, to fix with one tap. A wrong one would go out in public with the post. */
export function NameTags({ names, language, busy, onFix }: {
  names: SpokenName[];
  language: LanguageCode;
  busy: boolean;
  onFix: (heard: string, typed: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [fixed, setFixed] = useState<string[]>([]);
  const box = useRef<HTMLInputElement>(null);
  const leaving = useRef(false);
  const list = useRef<HTMLUListElement>(null);
  /** Which tag gets the keyboard back when its form closes. */
  const back = useRef(-1);

  useEffect(() => {
    if (open !== null || back.current < 0) return;
    list.current?.children[back.current]?.querySelector("button")?.focus();
    back.current = -1;
  }, [open]);

  const comeBack = (heard: string) => { back.current = names.findIndex((name) => name.heard === heard); };

  const save = (heard: string) => {
    if (leaving.current) return;
    leaving.current = true;
    const typed = box.current?.value.trim() ?? "";
    if (typed) {
      onFix(heard, typed);
      setFixed((old) => [...old, typed]);
    }
    setOpen(null);
  };

  return (
    <section aria-labelledby="names" className="rounded-2xl border-[3px] border-ink bg-white p-5 sm:p-7">
      <h2 id="names" className="font-display text-3xl leading-tight">Did I get these names right?</h2>
      <p className="mt-1 text-lg leading-snug">They go in your posts spelled like this. Tap a wrong one to fix it.</p>
      <ul ref={list} className="mt-4 flex flex-wrap gap-3">
        {names.map(({ heard, english }) => {
          const shown = english || heard;
          if (open === heard) {
            return (
              <li key={heard} className="max-w-full">
                <form className="flex max-w-full gap-2" onSubmit={(event) => { event.preventDefault(); comeBack(heard); save(heard); }}>
                  <input
                    ref={box} autoFocus defaultValue={shown} maxLength={NAME_LIMIT} aria-label={`Right spelling of ${shown}`} autoComplete="off" autoCapitalize="words" spellCheck={false}
                    onFocus={(event) => event.target.select()}
                    // Going on without Save must not lose what was typed. Someone who went elsewhere keeps their place.
                    onBlur={(event) => { if (event.currentTarget.form?.contains(event.relatedTarget)) comeBack(heard); save(heard); }}
                    onKeyDown={(event) => { if (event.key === "Escape") { leaving.current = true; comeBack(heard); setOpen(null); } }}
                    className={`min-h-12 w-56 min-w-0 rounded-lg border-2 border-ink bg-white px-3.5 font-native text-lg ${FOCUS}`}
                  />
                  <button type="submit" className={`min-h-12 rounded-lg bg-ink px-4 text-lg font-semibold text-white hover:bg-geru ${FOCUS}`}>Save</button>
                </form>
              </li>
            );
          }
          const Icon = fixed.includes(shown) ? Check : Pencil;
          return (
            <li key={heard} className="max-w-full">
              <button
                type="button" disabled={busy} aria-label={`Fix ${shown}`} onClick={() => { leaving.current = false; setOpen(heard); }}
                className={`flex min-h-12 max-w-full items-center gap-2.5 rounded-lg border-2 border-ink px-3.5 py-1.5 text-left hover:bg-cream disabled:opacity-60 ${fixed.includes(shown) ? "bg-signal" : "bg-white"} ${FOCUS}`}
              >
                <span className="min-w-0 wrap-anywhere leading-tight">
                  <span className="block font-native text-lg font-semibold">{shown}</span>
                  {english && heard !== english && <span lang={htmlLang(language)} className="block font-native text-ink-soft">{heard}</span>}
                </span>
                <Icon aria-hidden="true" size={18} className="shrink-0" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
