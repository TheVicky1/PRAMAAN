import type { ReactNode } from "react";

/** Same colours as the marketing pages and app shell (#45). */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#fff8e9] text-[#1b1642]">
      <header className="border-b-4 border-[#1b1642] bg-[#ffc72c] print:hidden">
        <p className="mx-auto max-w-xl px-5 py-3 text-lg font-bold">Agnipariksha: the name test</p>
      </header>
      <main className="mx-auto w-full max-w-xl grow px-5 py-8">{children}</main>
    </div>
  );
}

export function BadLink() {
  return (
    <PageFrame>
      <h1 className="text-2xl font-bold">This link does not work</h1>
      <p className="mt-3 text-lg">
        Open the full link you were given after you sent your names. If it still does not work, ask
        the person who invited you.
      </p>
    </PageFrame>
  );
}
