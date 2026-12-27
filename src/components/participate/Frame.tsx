import type { ReactNode } from "react";

/** The page around a participant. No menus: they came for one thing. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper font-brand text-ink">
      <header className="bg-signal">
        <p className="mx-auto max-w-4xl px-5 py-3 font-display text-2xl sm:px-8">PRAMAAN</p>
        <div aria-hidden="true" className="h-7 bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x" />
      </header>
      <main className="mx-auto w-full max-w-4xl grow px-5 py-8 sm:px-8 sm:py-12">{children}</main>
    </div>
  );
}
