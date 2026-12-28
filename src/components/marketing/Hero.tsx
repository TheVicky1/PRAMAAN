import Link from "next/link";
import { CampusScene } from "./campus/CampusScene";

const NAV_LINKS = [
  { label: "Languages", href: "#languages" },
  { label: "Sarvam", href: "#sarvam" },
  { label: "Share", href: "#share" },
  { label: "Safety", href: "#safety" },
  { label: "Questions", href: "#faq" },
] as const;

/** Each step has its own camera position in campus/engine.ts, in the same order. */
const STEPS = [
  {
    title: "Say it",
    body: "Talk for 20 seconds in your own language. PRAMAAN picks out your name, college and role, then reads them back so you can fix anything by voice.",
  },
  {
    title: "Wear it",
    body: "Your ID card carries your name in English and in your own script, with a QR code anyone at the gate can check.",
  },
  {
    title: "Post it",
    body: "Talk about your event and get four finished posts, with captions already written for LinkedIn, WhatsApp, X and Instagram. Pick the one that sounds like you.",
  },
] as const;

export function Hero() {
  return (
    <div data-campus-track className="relative bg-signal font-brand text-ink">
      <div className="sticky top-0 -mb-[100svh] h-svh overflow-hidden">
        <CampusScene scene="day" />
      </div>

      <section aria-labelledby="hero-heading" className="screen flex flex-col">
        <header className="flex items-center justify-between px-5 pt-5 sm:px-[3vw]">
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

        <div className="px-5 pt-[5svh] sm:px-[3vw] lg:pt-[3svh]">
          <h1 id="hero-heading" className="font-display text-[clamp(2rem,10.9vw,5.5rem)] leading-[1.04] lg:text-[min(5.6vw,10.4svh)]">
            Say your name.
            <br />
            Wear it right.
          </h1>
          <p className="mt-4 max-w-[38ch] text-xl leading-normal text-pretty lg:mt-[1.6svh] lg:text-[clamp(1.05rem,2.5svh,1.7rem)]">
            Talk for 20 seconds in your own language. Get an event badge in two
            scripts, and a post about it that&rsquo;s ready to share.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-[2.6svh]">
            <Link href="/app/organiser" className="hand-drawn bg-ink px-7 py-3 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:py-2.5">
              Enter PRAMAAN
            </Link>
            <Link href="/agnipariksha" className="hand-drawn bg-white px-7 py-3 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink max-sm:hidden lg:py-2.5">
              See the name test scores
            </Link>
          </div>
        </div>
      </section>

      {STEPS.map((step) => (
        <section key={step.title} className="screen flex items-end px-5 pb-8 sm:px-[3vw] lg:items-center lg:pb-0">
          <div className="hand-drawn w-full bg-paper p-6 sm:max-w-[30rem] sm:p-9 lg:w-[34vw] lg:max-w-[36rem]">
            <h2 className="font-display text-[clamp(2.6rem,min(12svh,16vw),6.5rem)] leading-none">{step.title}</h2>
            <p className="mt-4 text-lg leading-relaxed sm:text-xl sm:leading-relaxed">{step.body}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
