"use client";

import { Check, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SAMPLE_QR_PATH, SAMPLE_QR_SIZE } from "./sample-qr";
import { LOST_CHECKS, SARVAM_TOOLS, type BadgePart } from "./sarvam-tools";
import { tiltHandlers } from "./tilt";

/** The gap left on the badge by the missing tool. */
function Missing({ children }: { children: ReactNode }) {
  return (
    <span className="block rounded-lg border-[2.5px] border-dashed border-geru px-3 py-2 text-lg font-medium leading-snug text-geru">
      {children}
    </span>
  );
}

function CheckLine({ lost, children }: { lost: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-2.5 ${lost ? "text-geru line-through decoration-2" : ""}`}>
      {lost ? <X className="size-5 shrink-0" strokeWidth={2.75} /> : <Check className="size-5 shrink-0 text-[#12805c]" strokeWidth={2.75} />}
      {children}
    </li>
  );
}

function BadgeWithout({ part }: { part: BadgePart | null }) {
  const noDetails = part === "details";
  const lost = part ? LOST_CHECKS[part] : [];
  return (
    <div className="hand-drawn w-[19rem] overflow-hidden bg-white text-ink sm:w-[22rem] lg:w-[min(27vw,50svh)]">
      <p className="border-b-[2.5px] border-ink bg-signal px-6 py-3 font-display text-2xl">Sangam Tech Fest</p>
      <div className="h-7 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />
      <div className="flex min-h-[9.5rem] flex-col justify-center gap-1.5 px-6 pt-3 lg:min-h-[21svh]">
        {noDetails ? (
          <Missing>&ldquo;my name is aishwarya mishra i am from lucknow i am speaking on the 12th&rdquo;</Missing>
        ) : part === "name" ? (
          <Missing>Name typed at the desk</Missing>
        ) : (
          <>
            {part === "script" ? (
              <Missing>No Hindi name</Missing>
            ) : (
              <p lang="hi" className="whitespace-nowrap font-native text-[2.1rem] font-bold leading-[1.35] lg:text-[min(2.9vw,5.4svh)]">ऐश्वर्या मिश्रा</p>
            )}
            <p className="text-xl font-medium text-ink-soft lg:text-2xl">Aishwarya Mishra</p>
          </>
        )}
        {!noDetails && <p className="text-lg">Speaker, Lucknow</p>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-3 border-t-2 border-dashed border-ink/30 px-6 py-4">
        <ul className="space-y-1.5 text-lg leading-tight">
          <CheckLine lost={lost.includes("letter")}>Letter read</CheckLine>
          <CheckLine lost={lost.includes("match")}>Names match</CheckLine>
          <CheckLine lost={lost.includes("voice")}>Heard by owner</CheckLine>
        </ul>
        <svg viewBox={`0 0 ${SAMPLE_QR_SIZE} ${SAMPLE_QR_SIZE}`} shapeRendering="crispEdges" className="size-20 shrink-0 fill-ink lg:size-[min(6rem,12svh)]">
          <path d={SAMPLE_QR_PATH} />
        </svg>
      </div>
      <p className="px-6 pb-3 text-ink-soft">Issued by Sangam Tech Fest</p>
    </div>
  );
}

export function SarvamSection() {
  const [id, setId] = useState("mayura");
  const tool = SARVAM_TOOLS.find((item) => item.id === id) ?? SARVAM_TOOLS[0];

  return (
    <section
      id="sarvam"
      aria-labelledby="sarvam-heading"
      {...tiltHandlers}
      className="screen grid content-center gap-x-[5vw] gap-y-10 overflow-hidden bg-rani px-5 py-14 font-brand text-ink sm:px-[5vw] lg:grid-cols-[1.3fr_1fr] lg:items-center lg:py-6"
    >
      <div>
        <h2 id="sarvam-heading" className="max-w-[16ch] font-display text-[clamp(2.6rem,min(5.6vw,11svh),6.5rem)] leading-[1.03] text-balance">
          Eleven Sarvam tools behind one badge
        </h2>
        <fieldset className="mt-[3.2svh]">
          <legend className="mb-3 text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">
            Take one away and see what you lose.
          </legend>
          <div className="flex flex-wrap gap-2">
            {SARVAM_TOOLS.map((item) => (
              <label
                key={item.id}
                className="cursor-pointer rounded-lg border-2 border-ink/50 px-3.5 py-1.5 text-lg font-semibold transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-checked:line-through has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink lg:py-[0.9svh]"
              >
                <input type="radio" name="sarvam-tool" value={item.id} checked={item.id === id} onChange={() => setId(item.id)} className="sr-only" />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div aria-live="polite" className="mt-[3.2svh] min-h-[8.5em] max-w-[48ch] text-lg leading-normal sm:min-h-[6em] lg:text-[clamp(1.05rem,2.4svh,1.45rem)]">
          <p><strong className="font-semibold">{tool.name}:</strong> {tool.does}</p>
          <p className="mt-1.5"><strong className="font-semibold">Without it:</strong> {tool.without}</p>
          {tool.part === null && <p className="mt-1.5">The badge itself stays the same.</p>}
        </div>
      </div>

      {/* Shows the "Without it" sentence, so it is hidden from screen readers. */}
      <div aria-hidden="true" className="flex justify-center perspective-[1400px]">
        <div className="tilt"><BadgeWithout part={tool.part} /></div>
      </div>
    </section>
  );
}
