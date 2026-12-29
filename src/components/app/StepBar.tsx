import type { Back } from "./back";
import { BackBar, type StepBack } from "./BackBar";

/** The way back, and where someone is in a task with several steps. */
export function StepBar({ back, steps, at }: { back: Back | StepBack; steps: readonly string[]; at: number }) {
  return (
    <BackBar back={back}>
      <ol aria-label="Steps" className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {steps.map((name, index) => {
          const done = index < at;
          const now = index === at;
          return (
            <li key={name} aria-current={now ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-3">
              {index > 0 && <span aria-hidden="true" className={`h-0.5 w-6 max-md:hidden lg:w-12 ${done || now ? "bg-current" : "bg-current/25"}`} />}
              <span aria-hidden="true" className={`grid size-7 place-items-center rounded-full border-2 border-current text-base font-bold leading-none ${done ? "bg-ink text-white" : now ? "bg-signal text-ink" : "opacity-40"}`}>{done ? "✓" : index + 1}</span>
              <span className={`text-lg leading-none ${now ? "font-semibold" : "max-md:sr-only"} ${!now && !done ? "opacity-60" : ""}`}>{name}{done && <span className="sr-only">, done</span>}</span>
            </li>
          );
        })}
      </ol>
    </BackBar>
  );
}
