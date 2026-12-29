import Image from "next/image";
import Link from "next/link";
import { FIRST_BADGE, PLATFORM_LINKS } from "@/components/app/platform-links";

const PANEL = "hand-drawn group h-full overflow-hidden focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt";
const BUTTON = "hand-drawn inline-block px-5 py-2 text-lg font-semibold";

export default function PlatformStartPage() {
  const [organiser, participant, agnipariksha] = PLATFORM_LINKS;
  const big = [
    { href: FIRST_BADGE, title: "Get a badge", text: "Say your name in your own language. Try it with a sample event, no account needed.", action: "Make a sample badge", art: participant.art, look: "bg-rani" },
    { href: organiser.href, title: organiser.choice, text: organiser.summary, action: organiser.action, art: organiser.art, look: "bg-signal" },
  ];
  const small = [
    { href: "/post", title: "Make a post", text: "Talk for 20 seconds about your event and get a finished post.", action: "Start talking", look: "bg-night text-white", button: "bg-signal text-ink group-hover:bg-white" },
    { href: participant.href, title: participant.choice, text: participant.summary, action: participant.action, look: "bg-white", button: "bg-ink text-white group-hover:bg-geru" },
    { href: agnipariksha.href, title: agnipariksha.choice, text: agnipariksha.summary, action: agnipariksha.action, look: "bg-peacock text-white", button: "bg-white text-ink group-hover:bg-signal" },
  ];

  return (
    <div className="fill flex flex-col gap-4 lg:gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display text-[clamp(2.25rem,5vw,3.25rem)] leading-tight">What would you like to do?</h1>
        <Link href="/yatra" className="hand-drawn bg-white px-4 py-1.5 text-base font-semibold text-ink hover:bg-signal focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt">
          Try Naam Yatra
        </Link>
      </div>

      {/* The drawings are decorative: each panel's text already says where it goes. */}
      <ul className="grid grow gap-4 md:grid-cols-6 lg:grid-rows-[1.5fr_1fr] lg:gap-5">
        {big.map(({ href, title, text, action, art, look }) => (
          <li key={href} className="md:col-span-3">
            <Link href={href} className={`${PANEL} ${look} grid lg:grid-cols-2`}>
              <span className="flex flex-col items-start p-5 max-lg:order-last sm:p-7">
                <span className="font-display text-4xl leading-tight">{title}</span>
                <span className="mb-5 mt-2 max-w-[30ch] text-xl leading-snug">{text}</span>
                <span className={`${BUTTON} mt-auto bg-ink text-white group-hover:bg-geru`}>{action}</span>
              </span>
              <span className="relative min-h-36 border-ink max-lg:border-b-[2.5px] lg:border-l-[2.5px]">
                <Image src={art.src} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 768px) 48vw, 95vw" quality={90} priority className="object-cover" />
              </span>
            </Link>
          </li>
        ))}
        {small.map(({ href, title, text, action, look, button }) => (
          <li key={href} className="md:col-span-2">
            <Link href={href} className={`${PANEL} ${look} flex flex-col items-start p-5 sm:p-7`}>
              <span className="font-display text-3xl leading-tight">{title}</span>
              <span className="mb-4 mt-1.5 max-w-[32ch] text-lg leading-snug">{text}</span>
              <span className={`${BUTTON} mt-auto ${button}`}>{action}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
