import type { ComponentProps, ReactNode } from "react";
import type { OrganiserApiError } from "./organiser-api";

export const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt";
export const PRIMARY = `hand-drawn inline-block bg-ink px-6 py-2.5 text-lg font-semibold text-white hover:bg-geru disabled:cursor-progress disabled:opacity-60 ${FOCUS}`;
export const SECONDARY = `hand-drawn inline-block bg-white px-5 py-2 text-lg font-semibold text-ink hover:bg-cream disabled:cursor-progress disabled:opacity-60 ${FOCUS}`;
const INPUT = "mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 text-lg placeholder:text-ink-soft/70 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt";

interface FieldProps {
  label: string;
  hint?: string;
}

export function TextField({ label, hint, id, ...input }: FieldProps & ComponentProps<"input"> & { id: string }) {
  return (
    <div>
      <label htmlFor={id} className="text-lg font-semibold">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-ink-soft">{hint}</p>}
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={INPUT}
        {...input}
      />
    </div>
  );
}

export function Problem({ error, onRetry }: { error: OrganiserApiError | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border-2 border-geru bg-white px-4 py-3 text-lg">
      <p>{error.message}</p>
      {error.sessionEnded && (
        // A new tab, so whatever is typed on this page is still here afterwards.
        <a href="/app/organiser" target="_blank" className={`rounded-sm font-semibold underline underline-offset-4 ${FOCUS}`}>
          Sign in in a new tab
        </a>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} className={`rounded-sm font-semibold underline underline-offset-4 ${FOCUS}`}>
          Retry
        </button>
      )}
    </div>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-tight wrap-anywhere">{children}</h1>;
}
