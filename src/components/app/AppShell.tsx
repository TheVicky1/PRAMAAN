import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";

/** The frame of every page: the same header, and the content under it. */
export function AppShell({ children, menu, strip, width = "max-w-6xl" }: {
  children: ReactNode;
  menu?: boolean;
  strip?: boolean;
  /** The widest the content gets. */
  width?: "max-w-6xl" | "max-w-4xl" | "max-w-xl";
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper font-brand text-ink">
      <a
        href="#app-content"
        className="sr-only z-10 rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <SiteHeader menu={menu} strip={strip} />
      <main id="app-content" className={`mx-auto w-full grow px-5 py-8 sm:px-8 sm:py-12 print:px-5 print:py-8 ${width}`}>{children}</main>
    </div>
  );
}
