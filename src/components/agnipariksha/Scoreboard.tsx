import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { STEP_ORDER, percent } from "@/lib/agnipariksha/stats";
import {
  LANGUAGE_BY_CODE,
  SUPPORTED_LANGUAGES,
  type AgniparikshaStatsResponse,
  type AgniparikshaStep,
  type AgniparikshaStepStats,
} from "@/types/pramaan";

const STEP: Record<AgniparikshaStep, { name: string; what: string }> = {
  hear: { name: "Hear", what: "The owner says the name. Saaras writes it down." },
  read: { name: "Read", what: "Document AI reads the name from a photo of a letter." },
  write: { name: "Write", what: "Mayura turns the English spelling into the owner's script." },
  say: { name: "Say", what: "Bulbul says the name. The owner listens and decides." },
};

const NO_DATA = "Not enough data yet";
const INK_BUTTON =
  "inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#1b1642] px-5 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2f44e0]";

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#fff8e9] text-[#1b1642]">
      <header className="border-b-4 border-[#1b1642] bg-[#ffc72c]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-6 px-5 py-2 text-lg">
          <p className="py-1 font-bold">Agnipariksha: the name test</p>
          <Link href="/" className="rounded-sm py-1 font-semibold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2f44e0]">
            Back to PRAMAAN
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 pt-10 pb-20">{children}</main>
    </div>
  );
}

export function ScoreboardUnavailable() {
  return (
    <Frame>
      <h1 className="text-3xl font-bold">The scores cannot be loaded right now</h1>
      <p className="mt-3 text-lg">Reload the page in a minute.</p>
    </Frame>
  );
}

function Meter({ label, part, whole, color }: { label: string; part: number; whole: number; color: string }) {
  const value = percent(part, whole);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span>{label}</span>
        <span className="tabular-nums">
          {value === null ? (
            NO_DATA
          ) : (
            <>
              <strong className="text-xl">{value}%</strong> ({part} of {whole})
            </>
          )}
        </span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-3 overflow-hidden rounded-sm bg-[#1b1642]/12">
        <div className="h-full rounded-r-sm" style={{ width: `${value ?? 0}%`, background: color }} />
      </div>
    </div>
  );
}

function StepRow({ row }: { row: AgniparikshaStepStats }) {
  return (
    <li className="grid gap-x-10 gap-y-3 border-t-2 border-[#1b1642]/15 py-6 md:grid-cols-[2fr_3fr]">
      <div>
        <h3 className="text-2xl font-bold">{STEP[row.step].name}</h3>
        <p className="mt-1 text-[#55506f]">{STEP[row.step].what}</p>
      </div>
      <div className="grid content-center gap-4">
        <Meter label="Passed the automatic check" part={row.autoPassed} whole={row.total} color="#2f44e0" />
        {row.step === "say" ? (
          <Meter label="Accepted by the owner" part={row.ownerPassed} whole={row.ownerJudged} color="#b93a20" />
        ) : null}
      </div>
    </li>
  );
}

function GapNumber({ stats }: { stats: AgniparikshaStatsResponse }) {
  const say = stats.byStep.find((row) => row.step === "say");
  const rejected = say ? say.ownerJudged - say.ownerPassed : 0;
  const gap = stats.gapNumberPercent;
  return (
    <section aria-labelledby="gap" className="mt-14 rounded-xl bg-[#1b1642] p-6 text-[#fff8e9] sm:p-10">
      <h2 id="gap" className="text-2xl font-bold">
        The Gap Number
      </h2>
      <p className="mt-3 text-4xl font-bold text-[#ffc72c] sm:text-5xl">{gap === null ? NO_DATA : `${gap}%`}</p>
      <p className="mt-4 max-w-2xl text-lg">
        {gap === null
          ? "No owner has rejected a clip yet. When one does, this shows how often the automatic check had missed the problem."
          : `Owners rejected ${rejected} ${rejected === 1 ? "clip" : "clips"} of their names. The automatic check had passed ${gap}% of them.${gap > 0 ? " Only the owner could hear the mistake." : ""}`}
      </p>
    </section>
  );
}

function LanguageTable({ stats }: { stats: AgniparikshaStatsResponse }) {
  return (
    <section aria-labelledby="languages" className="mt-14">
      <h2 id="languages" className="text-3xl font-bold">
        Scores by language
      </h2>
      <p className="mt-2 max-w-2xl text-[#55506f]">
        Hear, Read and Write show names that passed the automatic check. Say shows clips the owner accepted, out of the
        clips they heard. A dash means not tested yet.
      </p>
      <div className="mt-5 overflow-x-auto" role="region" aria-labelledby="languages" tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm tabular-nums sm:text-base">
          <thead>
            <tr className="border-b-2 border-[#1b1642]">
              <th scope="col" className="py-2 pr-4">Language</th>
              {STEP_ORDER.map((step) => (
                <th key={step} scope="col" className="px-1.5 py-2 sm:px-3">
                  {STEP[step].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SUPPORTED_LANGUAGES.map((language) => (
              <tr key={language.code} className="border-b border-[#1b1642]/15">
                <th scope="row" className="py-3 pr-2 font-semibold sm:pr-4">
                  {language.englishName}{" "}
                  <span lang={language.code.slice(0, 2)} className="block font-normal text-[#55506f] sm:inline">
                    {language.nativeName}
                  </span>
                </th>
                {STEP_ORDER.map((step) => {
                  const row = stats.byLanguage.find((r) => r.languageCode === language.code && r.step === step);
                  const [part, whole] =
                    step === "say" ? [row?.ownerPassed, row?.ownerJudged] : [row?.autoPassed, row?.total];
                  return (
                    <td key={step} className="px-1.5 py-3 whitespace-nowrap sm:px-3">
                      {whole ? `${part} of ${whole}` : <span aria-label="Not tested yet">–</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Examples({ examples }: { examples: AgniparikshaStatsResponse["consentedExamples"] }) {
  return (
    <section aria-labelledby="examples" className="mt-14">
      <h2 id="examples" className="text-3xl font-bold">
        Names that went wrong
      </h2>
      <p className="mt-2 max-w-2xl text-[#55506f]">
        Shown only when the volunteer agreed. We never show parents&apos; names or addresses.
      </p>
      {examples.length === 0 ? (
        <p className="mt-5 text-lg">No examples to show yet.</p>
      ) : (
        <ul className="mt-5">
          {examples.map((example, index) => {
            const lang = example.languageCode.slice(0, 2);
            return (
              <li
                key={index}
                className="grid gap-x-10 gap-y-2 border-t-2 border-[#1b1642]/15 py-5 md:grid-cols-[2fr_3fr]"
              >
                <div className="min-w-0 break-words">
                  <p lang={lang} className="text-2xl font-semibold">
                    {example.expectedNative}
                  </p>
                  <p className="text-[#55506f]">
                    {example.originalName}, {LANGUAGE_BY_CODE[example.languageCode]?.englishName}
                  </p>
                </div>
                <dl className="grid min-w-0 grid-cols-[8rem_1fr] content-center gap-x-4 gap-y-1 break-words">
                  <dt className="text-[#55506f]">Failed test</dt>
                  <dd>{example.step === "say" ? "Say: the owner rejected the clip" : STEP[example.step].name}</dd>
                  <dt className="text-[#55506f]">{example.step === "say" ? "Saaras heard" : "Sarvam gave"}</dt>
                  <dd className="min-w-0">{example.modelOutput}</dd>
                  {example.step === "say" ? (
                    <>
                      <dt className="text-[#55506f]">Accepted fix</dt>
                      <dd lang={example.acceptedRespelling ? lang : undefined} className="min-w-0 font-semibold">
                        {example.acceptedRespelling ?? "None yet"}
                      </dd>
                    </>
                  ) : null}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Method() {
  return (
    <section aria-labelledby="method" className="mt-14 max-w-2xl">
      <h2 id="method" className="text-3xl font-bold">
        How we test
      </h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-lg">
        <li>Volunteers give their own names and places, spelled the way they spell them.</li>
        <li>The automatic check is strict. A different spelling that sounds the same counts as a miss.</li>
        <li>In the Say test, the owner listens to the exact clip that the automatic check passed or failed.</li>
        <li>If a Sarvam call fails, we run it again. It never counts as a wrong name.</li>
        <li>Volunteers chose to take part, so these scores describe this group and not all of India.</li>
      </ul>
    </section>
  );
}

export function Scoreboard({ stats }: { stats: AgniparikshaStatsResponse }) {
  const hasData = stats.totalItems > 0;
  return (
    <Frame>
      <h1 className="max-w-3xl text-4xl leading-tight font-bold text-balance sm:text-5xl">
        Does Sarvam AI get our names right?
      </h1>
      <p className="mt-4 max-w-2xl text-lg">
        {hasData
          ? `We tested ${stats.totalItems} real ${stats.totalItems === 1 ? "name" : "names"} of people and places in four ways. For the spoken test, the person who gave the name was the judge.`
          : "We are testing real names of people and places in four ways. No results are in yet."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/agnipariksha/submit" className={`${INK_BUTTON} bg-[#1b1642] text-lg text-[#fff8e9]`}>
          Add your name
        </Link>
        <p className="text-[#55506f]">Takes about 8 minutes, in any of 10 languages. For ages 18 and up.</p>
      </div>
      <section aria-labelledby="tests" className="mt-12">
        <h2 id="tests" className="mb-5 text-3xl font-bold">
          The four tests
        </h2>
        <ul>
          {hasData
            ? stats.byStep.map((row) => <StepRow key={row.step} row={row} />)
            : STEP_ORDER.map((step) => (
                <li key={step} className="grid gap-x-10 gap-y-1 border-t-2 border-[#1b1642]/15 py-4 sm:grid-cols-[8rem_1fr] sm:items-baseline">
                  <h3 className="text-2xl font-bold">{STEP[step].name}</h3>
                  <p className="text-lg">{STEP[step].what}</p>
                </li>
              ))}
        </ul>
      </section>
      {hasData ? (
        <>
          <GapNumber stats={stats} />
          <LanguageTable stats={stats} />
          <Examples examples={stats.consentedExamples} />
        </>
      ) : null}
      <Method />
      {hasData ? (
        <section aria-labelledby="export" className="mt-14">
          <h2 id="export" className="text-3xl font-bold">
            Export Sarvam Feedback Report
          </h2>
          <p className="mt-2 max-w-2xl text-[#55506f]">
            What we tried, what happened, what we expected and a suggested fix, for each test.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="/api/agnipariksha/report?format=md" download className={`${INK_BUTTON} bg-[#1b1642] text-[#fff8e9]`}>
              <Download aria-hidden="true" size={20} /> Download Markdown
            </a>
            <a href="/api/agnipariksha/report?format=json" download className={INK_BUTTON}>
              <Download aria-hidden="true" size={20} /> Download JSON
            </a>
          </div>
        </section>
      ) : null}
    </Frame>
  );
}
