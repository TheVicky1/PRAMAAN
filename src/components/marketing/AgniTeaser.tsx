import Link from "next/link";
import type { AgniparikshaStatsResponse } from "@/types/pramaan";
import { ROUTES } from "./content";

const TESTS = [
  { step: "hear", name: "Hear", what: "Saaras transcribes the name spoken in a sentence." },
  { step: "read", name: "Read", what: "Document AI reads it off a letter." },
  { step: "write", name: "Write", what: "Mayura writes it in the holder’s script and back." },
  { step: "say", name: "Say", what: "Bulbul says it, and the owner decides if that is their name." },
] as const;

// Shows real numbers when the stats route has data. Until then it says the
// trial is running; it never shows made-up figures.
export default function AgniTeaser({ stats }: { stats?: AgniparikshaStatsResponse | null }) {
  const hasData = Boolean(stats && stats.totalItems > 0);
  return (
    <section id="agnipariksha" className="pm-agni" aria-labelledby="pm-agni-title">
      <h2 id="pm-agni-title">Agnipariksha: we tested Sarvam on our own names</h2>
      <p className="pm-agni-lede">
        Volunteers gave their names, their parents’ names and their home towns, with consent.
        Each one goes through four tests, and the person it belongs to is the judge.
      </p>
      <dl className="pm-tests">
        {TESTS.map((test) => {
          const row = stats?.byStep.find((s) => s.step === test.step);
          return (
            <div key={test.step}>
              <dt>{test.name}</dt>
              <dd>{test.what}</dd>
              <dd className="pm-test-score">
                {hasData && row && row.total > 0
                  ? `${row.ownerPassed} of ${row.total} accepted by the owner`
                  : "Trial in progress"}
              </dd>
            </div>
          );
        })}
      </dl>
      {hasData && stats ? (
        <p className="pm-gap">
          Gap number: {stats.gapNumberPercent}% of the pronunciations that passed an automatic
          check were rejected by the person named.
        </p>
      ) : null}
      <Link className="pm-btn pm-btn-quiet" href={ROUTES.scoreboard}>
        Open the scoreboard
      </Link>
    </section>
  );
}
