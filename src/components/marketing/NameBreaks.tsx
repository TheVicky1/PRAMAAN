import Link from "next/link";
import { journeyLink } from "@/components/app/platform-links";
import { htmlLang } from "@/lib/languages";
import { HOME } from "@/lib/yatra/stops";
import { BROKEN_NAME, BROKEN_STOPS } from "./broken-name";

/** Why a badge should come from the person's own voice. */
export function NameBreaks() {
  const end = BROKEN_STOPS[BROKEN_STOPS.length - 1].english;
  return (
    <section aria-labelledby="breaks-heading" className="screen grid items-center gap-x-[5vw] gap-y-10 border-t-[2.5px] border-ink bg-paper px-5 py-14 font-brand text-ink sm:px-[5vw] lg:grid-cols-[1fr_1.1fr] lg:py-6">
      <div>
        <h2 id="breaks-heading" className="font-display text-[clamp(2.4rem,min(5vw,10svh),6rem)] leading-[1.04] text-balance">
          Names break when others write them
        </h2>
        <p className="mt-5 max-w-[40ch] text-xl leading-normal text-pretty lg:text-[clamp(1.05rem,2.5svh,1.6rem)]">
          We sent a made-up name through six Indian scripts, one after another. {BROKEN_NAME} came back as {end}. Now part of it means &ldquo;astrologer&rdquo;.
        </p>
        <Link href={journeyLink(BROKEN_NAME)} className="hand-drawn mt-7 inline-block bg-ink px-7 py-2.5 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
          Watch it happen
        </Link>
      </div>
      <ol className="border-b-2 border-ink">
        <li className="flex items-baseline justify-between gap-4 border-t-2 border-ink py-2.5 lg:py-[1.3svh]">
          <span className="font-semibold">{HOME.city}</span>
          <span className="text-right text-xl font-bold lg:text-[clamp(1.1rem,3svh,1.8rem)]">{BROKEN_NAME}</span>
        </li>
        {BROKEN_STOPS.map(({ city, languageCode, native, english }, index) => (
          <li key={city} className={`flex items-baseline justify-between gap-4 border-t-2 border-ink/20 py-2.5 lg:py-[1.3svh] ${index === BROKEN_STOPS.length - 1 ? "-mx-3 bg-signal px-3" : ""}`}>
            <span className="font-semibold">{city}</span>
            <span className="min-w-0 text-right leading-snug">
              <span lang={htmlLang(languageCode)} className="block font-native text-ink-soft">{native}</span>
              <span className="block text-xl font-bold lg:text-[clamp(1.1rem,3svh,1.8rem)]">{english}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
