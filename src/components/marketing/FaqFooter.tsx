import { Plus } from "lucide-react";
import Link from "next/link";
import { SketchScene } from "./SketchScene";

const REPO_URL = "https://github.com/TheVicky1/PRAMAAN";

const FAQS = [
  {
    question: "Do I need an account to get a badge?",
    answer:
      "No. Open the link your organiser shares, choose your language and start talking. Only organisers sign in.",
  },
  {
    question: "What if it gets my name wrong?",
    answer:
      "You hear your details read aloud before you confirm them. If something is off, say the correction and it reads the new version back.",
  },
  {
    question: "Can I upload a letter instead of speaking?",
    answer:
      "Yes. Take a photo of your admission letter or upload the PDF. If the name on it doesn't match what you said, the organiser is asked to check before approving your badge.",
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
    ],
  },
  {
    title: "Agnipariksha",
    links: [
      { label: "Scoreboard", href: "/agnipariksha" },
      { label: "Add your name", href: "/agnipariksha/submit" },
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
        className="bg-paper font-brand text-ink"
      >
        <div className="mx-auto grid max-w-6xl gap-10 border-t-[2.5px] border-ink px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16 lg:py-28">
          <h2
            id="faq-heading"
            className="max-w-[12ch] font-display text-[2.6rem] leading-[1.08] sm:text-6xl"
          >
            Questions people ask first
          </h2>

          <div className="border-b-2 border-ink/25">
            {FAQS.map(({ question, answer }) => (
              <details key={question} name="faq" className="faq-item group border-t-2 border-ink/25 first:border-t-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-5 text-xl font-semibold leading-snug outline-offset-2 hover:text-geru focus-visible:outline-3 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
                  {question}
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  />
                </summary>
                <p className="max-w-[62ch] pb-6 pr-10 text-lg leading-relaxed text-ink-soft">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="overflow-hidden bg-night font-brand text-white">
        <div aria-hidden="true" className="h-10 bg-[url(/art/border.svg)] bg-repeat-x" />
        <div className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-20">
          <div className="grid gap-14 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div>
              <h2 className="max-w-[10ch] font-display text-[clamp(2.4rem,12.4vw,5rem)] leading-[1.04] lg:text-[clamp(3.5rem,5.5vw,5rem)]">
                See you at the next one
              </h2>
              <p className="mt-5 max-w-[36ch] text-xl leading-normal text-white/85">
                Running an event? Describe the badge in one line, share the link
                and let everyone say their own name.
              </p>
              <Link href="/app/organiser" className="hand-drawn mt-7 inline-block bg-signal px-7 py-3 text-lg font-semibold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
                Enter PRAMAAN
              </Link>
            </div>

            <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:pt-3">
              {FOOTER_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="font-semibold">{group.title}</h3>
                  <ul className="mt-2">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="inline-block rounded-sm py-1.5 text-white/75 underline-offset-4 hover:text-white hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="mt-16 flex flex-col gap-x-16 gap-y-3 border-t border-white/20 pt-6 text-white/75 lg:flex-row lg:justify-between">
            <p>
              PRAMAAN comes from <span lang="hi" className="font-display">प्रमाण</span>,
              the word for proof.
            </p>
            <p>
              Built for the Sarvam AI Year-End Hackathon, December 2026. Open
              source under the MIT License.
            </p>
          </div>
        </div>

        {/* The drawing closes the page. Phones see the stage close up. */}
        <div className="relative left-1/2 mt-8 w-[230vw] -translate-x-1/2 sm:w-[150vw] lg:left-0 lg:mt-4 lg:w-full lg:translate-x-0">
          <SketchScene scene="closing" sizes="(min-width: 1024px) 100vw, (min-width: 640px) 150vw, 230vw" />
        </div>
      </footer>
    </>
  );
}
