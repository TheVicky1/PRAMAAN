import { Volume2 } from "lucide-react";
import { sameName } from "@/lib/agnipariksha/match";
import type { StopResult, YatraStop } from "@/lib/yatra/stops";

interface Props {
  stop: YatraStop;
  result: StopResult;
  /** The spelling that arrived at this stop. */
  arrivedAs: string;
  onPlay: (audioBase64: string) => void;
}

/** A yellow platform sign with the traveller's name in place of the town's. */
export function StationBoard({ stop, result, arrivedAs, onPlay }: Props) {
  const changed = !sameName(arrivedAs, result.english);
  const { audioBase64 } = result;
  return (
    <div>
      <p className="mb-2 flex flex-wrap items-baseline gap-x-2 font-semibold">
        <span className="text-lg">{stop.city}</span>
        <span lang={stop.languageCode} className="font-native text-ink-soft">{stop.cityNative}</span>
      </p>
      <div className="border-4 border-ink bg-signal px-4 py-5 text-center">
        <p lang={stop.languageCode} className="font-native text-[clamp(1.6rem,6vw,2.4rem)] leading-snug font-bold break-words">
          {result.native}
        </p>
        <p className="mt-1 text-[clamp(1.15rem,4.4vw,1.6rem)] leading-snug font-bold break-words">{result.english}</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className={changed ? "font-semibold text-geru" : "text-ink-soft"}>
          {changed ? `Changed here. It arrived as ${arrivedAs}.` : "No change here."}
        </p>
        {audioBase64 ? (
          <button type="button" onClick={() => onPlay(audioBase64)} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-4 font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt">
            <Volume2 aria-hidden size={18} /> Hear it in {stop.languageName}
          </button>
        ) : (
          <p className="text-ink-soft">No sound for this stop.</p>
        )}
      </div>
    </div>
  );
}
