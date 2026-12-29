import Link from "next/link";
import { ADD_YOUR_NAME, FIRST_BADGE, NAV_LINKS, ORGANISER_HOME, SCOREBOARD } from "@/components/app/platform-links";
import { CampusScene } from "./campus/CampusScene";
import { HeroStart } from "./HeroStart";

/** Each step has its own camera position in campus/engine.ts, in the same order. */
const STEPS = [
  {
    title: "Post it",
    body: "Talk about your event for 20 seconds. PRAMAAN asks you one question, then gives you four finished posts for LinkedIn, WhatsApp, X and Instagram.",
    link: { href: "/post", label: "Make a post" },
  },
  {
    title: "Wear it",
    body: "Say your name and get an event badge in English and in your own script, with a QR code anyone at the gate can check.",
    link: { href: FIRST_BADGE, label: "Get a badge" },
  },
  {
    title: "Prove it",
    body: "Agnipariksha tests how well AI hears, reads, writes and says Indian names. You own the name, so you are the judge.",
    link: { href: ADD_YOUR_NAME, label: "Test your name" },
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
            {[...NAV_LINKS, { href: SCOREBOARD, label: "Agnipariksha" }].map((link) => (
              <Link key={link.href} href={link.href} className="rounded-sm text-lg font-medium underline-offset-6 hover:underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
                {link.label}
              </Link>
            ))}
          </nav>
          <Link href={ORGANISER_HOME} className="hand-drawn whitespace-nowrap bg-white px-4 py-1.5 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
            Organisers
          </Link>
        </header>

        <div className="px-5 pt-[5svh] sm:px-[3vw] lg:pt-[3svh]">
          <h1 id="hero-heading" className="font-display text-[clamp(2rem,10.9vw,5.5rem)] leading-[1.04] lg:text-[min(5.6vw,10.4svh)]">
            Post your story.
            <br />
            Own your name.
          </h1>
          <p className="mt-4 max-w-[38ch] text-xl leading-normal text-pretty lg:mt-[1.6svh] lg:text-[clamp(1.05rem,2.5svh,1.7rem)]">
            Talk in your own language. Get a post ready to share, an event badge
            in two scripts, and the final say on how AI says your name.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-[2.6svh]">
            <Link href="/post" className="hand-drawn bg-ink px-7 py-3 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:py-2.5">
              Make a post
            </Link>
            <HeroStart />
            <Link href={ADD_YOUR_NAME} className="hand-drawn bg-white px-7 py-3 text-lg font-semibold hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink lg:py-2.5">
              Test your name
            </Link>
          </div>
        </div>
      </section>

      {STEPS.map((step) => (
        <section key={step.title} className="screen flex items-end px-5 pb-8 sm:px-[3vw] lg:items-center lg:pb-0">
          <div className="hand-drawn w-full bg-paper p-6 sm:max-w-[30rem] sm:p-9 lg:w-[34vw] lg:max-w-[36rem]">
            <h2 className="font-display text-[clamp(2.6rem,min(12svh,16vw),6.5rem)] leading-none">{step.title}</h2>
            <p className="mt-4 text-lg leading-relaxed sm:text-xl sm:leading-relaxed">{step.body}</p>
            <Link href={step.link.href} className="hand-drawn mt-5 inline-block bg-signal px-6 py-2 text-lg font-semibold hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink">
              {step.link.label}
            </Link>
          </div>
        </section>
      ))}
    </div>
  );
}
