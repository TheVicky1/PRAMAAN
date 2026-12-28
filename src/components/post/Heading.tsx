"use client";

import { useEffect, useRef } from "react";

/** Takes focus when its step opens, so screen readers follow along. */
export function Heading({ children, lang, native = false }: { children: React.ReactNode; lang?: string; native?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <h1 ref={heading} tabIndex={-1} lang={lang} className={`text-balance outline-none wrap-anywhere ${native ? "font-native text-[clamp(2rem,5.5vw,3.75rem)] font-bold leading-[1.3]" : "font-display text-[clamp(2.75rem,7vw,5.25rem)] leading-[1.02]"}`}>
      {children}
    </h1>
  );
}
