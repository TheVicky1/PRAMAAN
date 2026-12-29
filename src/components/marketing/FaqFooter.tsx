import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CampusScene } from "./campus/CampusScene";

const REPO_URL = "https://github.com/TheVicky1/PRAMAAN";

const FAQS = [
  {
    question: "Do I need an account?",
    answer:
      "No. You can make a post straight away, even without a badge. For a badge, open the link your organiser shares and start talking. An account only keeps your badges on more than one phone.",
  },
  {
    question: "What if my badge gets my name wrong?",
    answer:
      "You hear your details read aloud before you confirm them. If something is off, say the correction and it reads the new version back.",
  },
  {
    question: "Will it make things up in my post?",
    answer:
      "Every post is checked against what you said, and lines you never said are taken out. The check can miss something, so read the preview before you share.",
  },
  {
    question: "Can someone copy my badge?",
    answer:
      "They can copy the picture, but the QR code still opens your record, with your name and its current status. Whoever is at the gate can see that it belongs to someone else.",
  },
  {
    question: "What gets shared when I post my badge?",
    answer:
      "The share image leaves out the QR code and card number, and the link goes to the event page. Your verification page is never part of the post.",
  },
  {
    question: "What is Agnipariksha?",
    answer:
      "A public test of how well Sarvam's AI models hear, read, write and say Indian names. The person who owns the name decides whether it was right, and accepted fixes improve how PRAMAAN pronounces it.",
  },
  {
    question: "Can I use PRAMAAN for official ID?",
    answer:
      "No. It is made for college events, hackathons and community groups. It doesn't issue identity documents and refuses requests to imitate them.",
  },
] as const;

const FOOTER_GROUPS = [
  {
    title: "Platform",
    links: [
      { label: "Organiser dashboard", href: "/app/organiser" },
      { label: "Participant demo", href: "/participate/demo" },
      { label: "Make a post", href: "/post" },
    ],
  },
  {
    title: "Agnipariksha",
    links: [
      { label: "Scoreboard", href: "/agnipariksha" },
      { label: "Test your name", href: "/agnipariksha/submit" },
      { label: "Send a name across India", href: "/yatra" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: REPO_URL },
      { label: "Report a problem", href: `${REPO_URL}/issues` },
      { label: "Security policy", href: `${REPO_URL}/blob/main/SECURITY.md` },
    ],
  },
] as const;

export function FaqFooter() {
  return (
    <>
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="screen grid border-t-[2.5px] border-ink bg-paper font-brand text-ink lg:grid-cols-[5fr_7fr]"
      >
        <div className="relative flex flex-col overflow-hidden border-ink bg-signal max-lg:border-b-[2.5px] lg:border-r-[2.5px]">
          <h2 id="faq-heading" className="px-5 pb-6 pt-12 font-display text-[clamp(2.6rem,min(5.6vw,11.5svh),6.5rem)] leading-[1.03] sm:px-[3vw] lg:pt-[7svh]">
            Questions people ask first
          </h2>
          <div className="relative min-h-56 grow border-t-[2.5px] border-ink">
            <Image src="/art/campus-queue.webp" alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" quality={90} className="object-cover object-[52%_100%]" />
          </div>
        </div>
        <div className="flex flex-col justify-center px-5 py-10 sm:px-[4vw] lg:py-4">
          <div className="border-b-2 border-ink/25">
            {FAQS.map(({ question, answer }, i) => (
              <details key={question} name="faq" open={i === 0} className="faq-item group border-t-2 border-ink/25 first:border-t-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-4 text-xl font-semibold leading-snug lg:py-[2.4svh] lg:text-[clamp(1.15rem,3svh,1.9rem)] outline-offset-2 hover:text-geru focus-visible:outline-3 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
                  {question}
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  />
                </summary>
                <p className="max-w-[70ch] pb-5 pr-10 text-lg leading-normal lg:text-[clamp(1.05rem,2.4svh,1.45rem)] text-ink-soft">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer data-campus-track className="screen flex flex-col overflow-hidden bg-night font-brand text-white">
        <CampusScene scene="night" />
        <div aria-hidden="true" className="relative h-10 shrink-0 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />
        <div className="relative grid gap-x-[5vw] gap-y-8 px-5 pb-[46svh] pt-8 sm:px-[3vw] lg:grid-cols-[1.25fr_1fr] lg:pb-0 lg:pt-[3.5svh]">
          <div>
            <h2 className="font-display text-[clamp(2.4rem,min(4.3vw,9svh),6rem)] leading-[1.04] lg:whitespace-nowrap">
              See you at the next one
            </h2>
            <p className="mt-[1.4svh] max-w-[48ch] text-lg leading-normal text-white/85 lg:text-[clamp(1rem,2.2svh,1.35rem)]">
              Running an event? Describe the badge in one line, share the link,
              and everyone goes home with a badge and a post.
            </p>
            <Link href="/app/organiser" className="hand-drawn mt-[2.2svh] inline-block bg-signal px-7 py-2.5 text-lg font-semibold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
              Create your event
            </Link>
          </div>
          <div>
            <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
              {FOOTER_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="font-semibold">{group.title}</h3>
                  <ul className="mt-1">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className="inline-block rounded-sm py-1 text-white/80 underline-offset-4 hover:text-white hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal">
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
            <p data-sky-line className="mt-[1.6svh] text-sm leading-normal text-white/75">
              PRAMAAN comes from <span lang="hi" className="font-display">प्रमाण</span>, the word for proof.
              Built for the Sarvam AI Year-End Hackathon, December 2026. MIT License.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
