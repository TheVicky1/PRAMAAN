import type { ReactNode } from "react";

/** Holds the main button. On a phone it stays at the bottom of the screen, above the menu if there is one. */
export function ActionBar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`space-y-2 max-md:order-last max-md:mt-auto max-md:sticky max-md:bottom-0 max-md:z-20 max-md:-mx-5 max-md:border-t-[2.5px] max-md:border-ink max-md:bg-paper max-md:px-5 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:pt-3 max-md:group-has-data-tabs/screen:bottom-16 max-md:group-has-data-tabs/screen:pb-3 print:hidden sm:max-md:-mx-8 sm:max-md:px-8 ${className}`}>
      {children}
    </div>
  );
}
