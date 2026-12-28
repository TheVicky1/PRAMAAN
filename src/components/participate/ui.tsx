"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { FOCUS } from "@/components/organiser/ui";
import { htmlLang } from "@/lib/languages";
import type { LanguageCode } from "@/types/pramaan";
import { phrase, type PhraseKey } from "./phrases";

export const LINK = `rounded-sm py-1.5 text-lg font-semibold underline underline-offset-4 ${FOCUS}`;
export const WIDE = "w-full text-center";

/** Their language first, English under it. */
export function Bilingual({ id, language }: { id: PhraseKey; language: LanguageCode }) {
  const { native, english } = phrase(id, language);
  return (
    <>
      <span lang={htmlLang(language)} className="block font-native leading-normal">{native}</span>
      <span className="block text-base font-medium leading-tight">{english}</span>
    </>
  );
}

export function StepTitle({ id, language }: { id: PhraseKey; language: LanguageCode }) {
  return <DualTitle {...phrase(id, language)} language={language} />;
}

/** The heading takes focus when a step opens, so screen readers follow along. */
export function DualTitle({ native, english, language }: { native: string; english: string; language: LanguageCode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <h1 ref={heading} tabIndex={-1} className="outline-none">
      <span lang={htmlLang(language)} className="block font-native text-[clamp(1.5rem,6vw,2.25rem)] font-bold leading-snug">{native}</span>
      <span className="mt-1 block text-xl leading-snug text-ink-soft">{english}</span>
    </h1>
  );
}

export function Notice({ children, action }: { children: ReactNode; action?: { label: string; onClick: () => void } }) {
  return (
    <div role="alert" className="rounded-lg border-2 border-geru bg-white px-4 py-3 text-lg leading-snug">
      <p>{children}</p>
      {action && <button type="button" onClick={action.onClick} className={LINK}>{action.label}</button>}
    </div>
  );
}
