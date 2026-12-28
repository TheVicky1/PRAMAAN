import Image from "next/image";
import Link from "next/link";
import { PLATFORM_LINKS } from "@/components/app/platform-links";

const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt";

export default function PlatformStartPage() {
  const [organiser, participant, agnipariksha] = PLATFORM_LINKS;

  return (
    <>
      <h1 className="font-display text-[clamp(2.5rem,6vw,4rem)] leading-tight">Where to start</h1>

      <div className="hand-drawn mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 bg-white p-6 sm:px-8">
        <p className="max-w-[46ch] text-xl leading-snug"><strong className="font-semibold">Just looking?</strong> Make a sample badge by speaking, or talk for 20 seconds and get a finished post. No account needed.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-3">
          {[{ href: "/participate/demo", action: "Make a sample badge" }, { href: "/post", action: "Make a post" }].map(({ href, action }) => (
            <Link key={href} href={href} className={`hand-drawn bg-signal px-6 py-2.5 text-lg font-semibold hover:bg-cream ${FOCUS}`}>{action}</Link>
          ))}
        </div>
      </div>

      {/* The drawings are decorative: each panel's text already says where it goes. */}
      <ul className="mt-5 grid gap-5 md:grid-cols-2">
        <li className="md:col-span-2">
          <Link href={organiser.href} className={`hand-drawn group grid h-full overflow-hidden bg-signal lg:grid-cols-[2fr_3fr] ${FOCUS}`}>
            <span className="flex flex-col items-start p-6 sm:p-9 max-lg:order-last">
              <span className="font-display text-4xl sm:text-5xl">{organiser.choice}</span>
              <span className="mt-3 max-w-[30ch] text-xl leading-snug">{organiser.summary}</span>
              <span className="hand-drawn mt-7 bg-ink px-6 py-2.5 text-lg font-semibold text-white group-hover:bg-geru lg:mt-auto">
                {organiser.action}
              </span>
            </span>
            <Image
              src={organiser.art.src}
              alt=""
              width={organiser.art.width}
              height={organiser.art.height}
              sizes="(min-width: 1152px) 650px, (min-width: 1024px) 58vw, 95vw"
              quality={90}
              priority
              className="h-full w-full border-ink object-cover max-lg:border-b-[2.5px] lg:border-l-[2.5px]"
            />
          </Link>
        </li>

        {[
          { link: participant, panel: "bg-rani text-ink", button: "bg-ink text-white group-hover:bg-geru" },
          { link: agnipariksha, panel: "bg-night text-white", button: "bg-signal text-ink group-hover:bg-white" },
        ].map(({ link, panel, button }) => (
          <li key={link.href}>
            <Link href={link.href} className={`hand-drawn group flex h-full flex-col overflow-hidden ${panel} ${FOCUS}`}>
              <Image
                src={link.art.src}
                alt=""
                width={link.art.width}
                height={link.art.height}
                sizes="(min-width: 1152px) 535px, (min-width: 768px) 48vw, 95vw"
                quality={90}
                className="aspect-8/5 w-full border-b-[2.5px] border-ink object-cover"
              />
              <span className="flex grow flex-col items-start p-6 sm:p-8">
                <span className="font-display text-3xl sm:text-4xl">{link.choice}</span>
                <span className="mb-7 mt-2 max-w-[32ch] text-xl leading-snug">{link.summary}</span>
                <span className={`hand-drawn mt-auto px-6 py-2.5 text-lg font-semibold ${button}`}>{link.action}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
