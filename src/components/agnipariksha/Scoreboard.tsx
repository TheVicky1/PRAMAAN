import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";
import { FullMessage } from "@/components/app/FullMessage";
import { NextStep } from "@/components/app/NextStep";
import { FIRST_BADGE, SCOREBOARD } from "@/components/app/platform-links";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import practice from "@/lib/agnipariksha/practice-run.json";
import { STEP_ORDER, percent } from "@/lib/agnipariksha/stats";
import { htmlLang } from "@/lib/languages";
import {
  LANGUAGE_BY_CODE,
  SUPPORTED_LANGUAGES,
  type AgniparikshaStatsResponse,
  type AgniparikshaStep,
  type AgniparikshaStepStats,
  type LanguageCode,
} from "@/types/pramaan";

const STEP: Record<AgniparikshaStep, { name: string; what: string }> = {
  hear: { name: "Hear", what: "The owner says the name. Saaras writes it down." },
  read: { name: "Read", what: "Document AI reads the name from a photo of a letter." },
  write: { name: "Write", what: "Mayura turns the English spelling into the owner's script." },
  say: { name: "Say", what: "Bulbul says the name. The owner listens and decides." },
};

const NO_DATA = "Not enough data yet";
const DOWNLOAD = "inline-flex! items-center gap-2";

const Frame = ({ children }: { children: ReactNode }) => <AppShell>{children}</AppShell>;

export function ScoreboardUnavailable() {
  return (
    <Frame>
      <FullMessage title="The scores cannot be loaded right now" text="Reload the page in a minute.">
        {/* A plain link, so the page is really loaded again. */}
        <a href={SCOREBOARD} className={PRIMARY}>Try again</a>
      </FullMessage>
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
    <li className="grid gap-x-10 gap-y-3 border-t-2 border-[#1b1642]/15 py-5 md:grid-cols-[2fr_3fr]">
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
    <section aria-labelledby="gap" className="hand-drawn mt-8 bg-[#1b1642] p-6 text-[#fff8e9] sm:p-8">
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
      <h2 id="languages" className="font-display text-3xl">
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
                  <span lang={htmlLang(language.code)} className="block font-normal text-[#55506f] sm:inline">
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
      <h2 id="examples" className="font-display text-3xl">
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
            const lang = htmlLang(example.languageCode);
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

/** One practice answer: right, or what Sarvam gave instead. */
function PracticeCell({ passed, output, lang }: { passed: boolean; output: string; lang: string }) {
  return (
    <td className="px-1.5 py-3 sm:px-3">
      {passed ? "Right" : <strong className="text-[#b93a20]">Wrong: <span lang={lang}>{output}</span></strong>}
    </td>
  );
}

/** Shown only until the first real name is tested. Never part of the real scores. */
function PracticeRun() {
  const right = (step: "write" | "say") => practice.names.filter((name) => name[step].passed).length;
  const total = practice.names.length;
  return (
    <section aria-labelledby="practice" className="mt-14 border-2 border-dashed border-[#1b1642]/50 p-5 sm:p-8">
      <h2 id="practice" className="font-display text-3xl">
        Practice run: made-up names
      </h2>
      <p className="mt-2 max-w-3xl text-lg">
        <strong>These are not real people, and no owner has judged them.</strong> We made up {total} names and tested them
        with a computer voice on {practice.testedOn}, to show how two of the tests work. They are not part of our scores,
        and real names will replace them.
      </p>
      <p className="mt-4 text-lg">
        Sarvam got {right("write")} of {total} right in Write, and {right("say")} of {total} in Say.
      </p>
      <div className="mt-5 overflow-x-auto" role="region" aria-labelledby="practice" tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm sm:text-base">
          <thead>
            <tr className="border-b-2 border-[#1b1642]">
              <th scope="col" className="py-2 pr-4">Made-up name</th>
              <th scope="col" className="px-1.5 py-2 sm:px-3">Write</th>
              <th scope="col" className="px-1.5 py-2 sm:px-3">Say, as Saaras heard it</th>
            </tr>
          </thead>
          <tbody>
            {practice.names.map((name) => {
              const code = name.languageCode as LanguageCode;
              const lang = htmlLang(code);
              return (
                <tr key={name.en} className="border-b border-[#1b1642]/15">
                  <th scope="row" className="py-3 pr-2 font-semibold sm:pr-4">
                    <span lang={lang}>{name.native}</span>
                    <span className="block font-normal text-[#55506f]">
                      {name.en}, {LANGUAGE_BY_CODE[code].englishName}
                    </span>
                  </th>
                  <PracticeCell {...name.write} lang={lang} />
                  <PracticeCell {...name.say} lang={lang} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Method() {
  return (
    <section aria-labelledby="method" className="max-w-2xl">
      <h2 id="method" className="font-display text-3xl">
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
      <div className="grid gap-x-14 gap-y-9 lg:grid-cols-[5fr_6fr]">
        <div>
          <h1 className="max-w-3xl font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-tight text-balance">
            Does Sarvam AI get our names right?
          </h1>
          <p className="mt-4 max-w-2xl text-xl leading-snug">
            {hasData
              ? `We tested ${stats.totalItems} real ${stats.totalItems === 1 ? "name" : "names"} of people and places in four ways. For the spoken test, the person who gave the name was the judge.`
              : "We are testing real names of people and places in four ways. No results are in yet."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/agnipariksha/submit" className={PRIMARY}>
              Add your name
            </Link>
            <p className="text-[#55506f]">Takes about 8 minutes, in any of 10 languages. For ages 18 and up.</p>
          </div>
          {hasData ? <GapNumber stats={stats} /> : null}
        </div>
        <section aria-labelledby="tests" className="flex flex-col">
          <h2 id="tests" className="mb-4 font-display text-3xl">
            The four tests
          </h2>
          <ul className={hasData ? "" : "grid grow gap-4 sm:grid-cols-2"}>
            {hasData
              ? stats.byStep.map((row) => <StepRow key={row.step} row={row} />)
              : STEP_ORDER.map((step) => (
                  <li key={step} className="hand-drawn bg-white p-5">
                    <h3 className="text-2xl font-bold">{STEP[step].name}</h3>
                    <p className="mt-1 text-lg leading-snug">{STEP[step].what}</p>
                  </li>
                ))}
          </ul>
        </section>
      </div>
      {hasData ? (
        <>
          <LanguageTable stats={stats} />
          <Examples examples={stats.consentedExamples} />
        </>
      ) : (
        <PracticeRun />
      )}
      <div className="mt-12 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[6fr_5fr]">
        <Method />
        <div className="space-y-10">
          {hasData ? (
            <section aria-labelledby="export">
              <h2 id="export" className="font-display text-3xl">
                Export Sarvam Feedback Report
              </h2>
              <p className="mt-2 max-w-2xl text-[#55506f]">
                What we tried, what happened, what we expected and a suggested fix, for each test.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href="/api/agnipariksha/report?format=md" download className={`${PRIMARY} ${DOWNLOAD}`}>
                  <Download aria-hidden="true" size={20} /> Download Markdown
                </a>
                <a href="/api/agnipariksha/report?format=json" download className={`${SECONDARY} ${DOWNLOAD}`}>
                  <Download aria-hidden="true" size={20} /> Download JSON
                </a>
              </div>
            </section>
          ) : null}
          <NextStep
            title="Get a badge with your name right"
            text="Say your name in your own language. You check it before it goes on the badge."
            go={{ href: FIRST_BADGE, label: "Get a badge" }}
          />
        </div>
      </div>
    </Frame>
  );
}
