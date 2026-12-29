"use client";

import Link from "next/link";
import { useState } from "react";
import { ORGANISER_HOME } from "@/components/app/platform-links";
import { SAMPLE_QR_PATH, SAMPLE_QR_SIZE } from "./sample-qr";
import { tiltHandlers } from "./tilt";

/** One line from an organiser, and the badge it could make. */
const BADGES = [
  { id: "speaker", role: "Speaker", line: "Red speaker badge with name, role and city", top: "bg-geru text-white", native: "ऐश्वर्या मिश्रा", name: "Aishwarya Mishra", detail: "City", value: "Lucknow" },
  { id: "mentor", role: "Mentor", line: "Blue mentor badge with name, role and college", top: "bg-cobalt text-white", native: "कबीर मेहता", name: "Kabir Mehta", detail: "College", value: "Sangam College" },
  { id: "volunteer", role: "Volunteer", line: "Green volunteer badge with name, role and team", top: "bg-peacock text-white", native: "मीरा जोशी", name: "Meera Joshi", detail: "Team", value: "Registration" },
] as const;

const STEPS = [
  { title: "Describe the badge", body: "One line is enough. Then move things around and add your logos." },
  { title: "Share one link", body: "People make their own badges by talking, so there is no list to type." },
  { title: "Approve", body: "Badges that need a closer look come first." },
  { title: "Scan at the gate", body: "Each scan checks the live record: valid, expired or revoked." },
] as const;

/** The badge layer from the organiser's side. */
export function OrganiserSection() {
  const [id, setId] = useState<(typeof BADGES)[number]["id"]>("mentor");
  const badge = BADGES.find((item) => item.id === id)!;

  return (
    <section id="organisers" aria-labelledby="organisers-heading" {...tiltHandlers} className="screen grid content-center gap-x-[5vw] gap-y-10 overflow-hidden border-t-[2.5px] border-ink bg-signal px-5 py-14 font-brand text-ink sm:px-[5vw] lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-6">
      <div>
        <h2 id="organisers-heading" className="font-display text-[clamp(2.4rem,min(5.4vw,10.5svh),6.2rem)] leading-[1.04] text-balance">
          Run the whole event from one line
        </h2>
        <ol className="mt-[3.2svh] max-w-[46rem] border-b-2 border-ink">
          {STEPS.map(({ title, body }) => (
            <li key={title} className="grid gap-x-6 border-t-2 border-ink py-2.5 sm:grid-cols-[13rem_1fr] sm:items-baseline lg:py-[1.7svh]">
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="text-lg leading-snug">{body}</p>
            </li>
          ))}
        </ol>
        <Link href={ORGANISER_HOME} className="hand-drawn mt-[3.6svh] inline-block bg-ink px-7 py-2.5 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
          Run an event
        </Link>
      </div>

      <div className="mx-auto w-full max-w-[30rem] perspective-[1400px]">
        <fieldset>
          <legend className="mb-3 text-lg font-semibold">Pick a line to see its badge</legend>
          <div className="grid gap-2">
            {BADGES.map((item) => (
              <label key={item.id} className="cursor-pointer rounded-lg border-2 border-ink/50 px-4 py-2 text-lg font-medium leading-snug transition-colors hover:border-ink has-checked:border-ink has-checked:bg-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink lg:py-[1svh]">
                <input type="radio" name="organiser-badge" value={item.id} checked={item.id === id} onChange={() => setId(item.id)} className="sr-only" />
                {item.line}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="tilt mx-auto mt-[3svh] w-[19rem] sm:w-[22rem]">
          <div className="hand-drawn overflow-hidden bg-white">
            <p className={`border-b-[2.5px] border-ink px-6 py-3 font-display text-2xl transition-colors ${badge.top}`}>Sangam Tech Fest</p>
            <div aria-hidden="true" className="h-7 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />
            <div className="px-6 pt-3">
              <p lang="hi" className="whitespace-nowrap font-native text-[clamp(1.9rem,4.8svh,2.6rem)] font-bold leading-[1.35]">{badge.native}</p>
              <p className="text-xl font-medium text-ink-soft">{badge.name}</p>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3 border-t-2 border-dashed border-ink/30 px-6 py-4">
              <dl className="space-y-2 leading-tight">
                <div><dt className="text-ink-soft">Role</dt><dd className="text-lg font-semibold">{badge.role}</dd></div>
                <div><dt className="text-ink-soft">{badge.detail}</dt><dd className="text-lg font-semibold">{badge.value}</dd></div>
              </dl>
              <svg aria-hidden="true" viewBox={`0 0 ${SAMPLE_QR_SIZE} ${SAMPLE_QR_SIZE}`} shapeRendering="crispEdges" className="size-20 shrink-0 fill-ink">
                <path d={SAMPLE_QR_PATH} />
              </svg>
            </div>
            <p className="px-6 pb-3 text-ink-soft">Issued by Sangam Tech Fest</p>
          </div>
        </div>
      </div>
    </section>
  );
}
