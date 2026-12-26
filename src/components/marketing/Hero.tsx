import Link from "next/link";
import { SketchScene } from "./SketchScene";

const NAV_LINKS = [
  { label: "Languages", href: "#languages" },
  { label: "Safety", href: "#safety" },
  { label: "Questions", href: "#faq" },
] as const;

export function Hero() {
  return (
    <div className="relative overflow-hidden bg-signal font-brand text-ink">
      <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-10">
        <Link href="/" className="rounded-sm font-display text-2xl focus-visible:outline-3 focus-visible:outline-ink">
          PRAMAAN
        </Link>
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="rounded-sm text-lg font-medium underline-offset-6 hover:underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
              {link.label}
            </a>
          ))}
        </nav>
        <Link href="/app" className="hand-drawn whitespace-nowrap bg-white px-4 py-1.5 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
          Open app
        </Link>
      </header>

      <div className="relative">
        <section aria-labelledby="hero-heading" className="relative z-10 px-5 pt-12 sm:px-10 lg:absolute lg:left-0 lg:top-0 lg:pt-[1.6vw]">
          <h1 id="hero-heading" className="font-display text-[clamp(2rem,10.9vw,5.5rem)] leading-[1.04] lg:text-[5.3vw]">
            Say your name.
            <br />
            Wear it right.
          </h1>
          <p className="mt-4 max-w-[46ch] text-xl leading-normal text-pretty lg:mt-[0.9vw] lg:max-w-[40ch] lg:text-[clamp(1rem,1.4vw,1.75rem)]">
            Talk for 20 seconds in your own language. Get an event badge with
            your name in English and in your own script.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-[1.4vw]">
            <Link href="/app/organiser" className="hand-drawn bg-ink px-7 py-3 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:max-xl:px-5 lg:max-xl:py-2 lg:max-xl:text-base">
              Enter PRAMAAN
            </Link>
            <Link href="/agnipariksha" className="hand-drawn bg-white px-7 py-3 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:max-xl:px-5 lg:max-xl:py-2 lg:max-xl:text-base">
              See the name test scores
            </Link>
          </div>
        </section>

        {/* Phones see the desk close up. On desktop the headline sits in the open sky on the left. */}
        <div className="relative left-1/2 -mt-2 w-[250vw] -translate-x-1/2 sm:-mt-16 sm:w-[165vw] lg:left-0 lg:mt-0 lg:w-full lg:translate-x-0 lg:pt-[16.5vw] xl:pt-[14vw]">
          <SketchScene scene="day" sizes="(min-width: 1024px) 100vw, (min-width: 640px) 165vw, 250vw" />
        </div>
      </div>
    </div>
  );
}
