import { Check, FileText, X } from "lucide-react";
import type { ReactNode } from "react";

function Guarantee({
  title,
  body,
  className,
  children,
}: {
  title: string;
  body: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <li className={`flex w-[84vw] shrink-0 snap-center flex-col justify-between gap-8 border-ink p-6 transition-[flex-grow] duration-500 sm:w-[60vw] sm:p-9 max-lg:border-r-[2.5px] lg:w-0 lg:grow lg:basis-0 lg:px-[1.8vw] lg:py-[4svh] lg:hover:grow-[1.35] lg:not-first:border-l-[2.5px] motion-reduce:transition-none ${className}`}>
      <div>
        <h3 className="font-display text-[1.9rem] leading-[1.12] lg:text-[clamp(1.6rem,min(2.7vw,5svh),3.2rem)]">
          {title}
        </h3>
        <p className="mt-4 max-w-[44ch] text-lg leading-normal lg:text-[clamp(1rem,2.2svh,1.35rem)]">{body}</p>
      </div>
      {/* Illustrates the sentence above, so it is hidden from screen readers. */}
      <div aria-hidden="true">{children}</div>
    </li>
  );
}

export function SafetySection() {
  return (
    <section
      id="safety"
      aria-labelledby="safety-heading"
      className="screen flex flex-col overflow-hidden bg-paper font-brand text-ink"
    >
      <h2 id="safety-heading" className="px-5 pb-[4.5svh] pt-[7svh] font-display text-[clamp(2.6rem,min(5.5vw,12.5svh),7.5rem)] leading-[1.03] sm:px-[3vw] lg:whitespace-nowrap">
        Four things PRAMAAN will not do
      </h2>

      {/* Side by side on desktop. On smaller screens they swipe, so the section stays one screen. */}
      <ul tabIndex={0} aria-label="Safety guarantees" className="flex grow snap-x snap-mandatory overflow-x-auto border-t-[2.5px] border-ink focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-cobalt lg:overflow-hidden">
          <Guarantee
            className="bg-ink text-white"
            title="Copy a government ID"
            body="Ask for an Aadhaar, PAN, passport, voter ID or driving licence lookalike and the request is refused before a template is made."
          >
            <div className="hand-drawn bg-white text-ink p-4 sm:p-5">
              <p className="text-sm text-ink-soft">Describe your badge</p>
              <p className="mt-1.5 rounded-lg border-2 border-[#c4321c] px-3.5 py-2.5 text-lg">
                Aadhaar style card for all attendees
              </p>
              <p className="mt-2.5 flex gap-2 leading-snug text-[#b02a16]">
                <X className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
                Government ID lookalike templates are not permitted (matched
                &quot;Aadhaar&quot;).
              </p>
            </div>
          </Guarantee>

          <Guarantee
            className="bg-signal"
            title="Keep your documents"
            body="We delete your letter as soon as its details are read. We save the badge details, and a note for the organiser if something doesn’t match. Sarvam, which reads it for us, may keep a copy for up to 8 days."
          >
            <div className="divide-y divide-line hand-drawn bg-white text-ink px-5">
              <p className="flex items-center gap-3 py-4 text-ink-soft">
                <FileText className="size-5 shrink-0" />
                <span className="line-through">admission-letter.pdf</span>
                <span className="ml-auto">Deleted</span>
              </p>
              <p className="flex items-center gap-3 py-4 font-medium">
                <Check className="size-5 shrink-0 text-[#12805c]" strokeWidth={2.5} />
                Name, college, role
                <span className="ml-auto font-normal text-ink-soft">Saved</span>
              </p>
            </div>
          </Guarantee>

          <Guarantee
            className="bg-peacock text-white"
            title="Put your details in the QR code"
            body="The code holds a random link and nothing else. Every scan checks the live record, so a revoked badge shows as revoked."
          >
            <div className="hand-drawn bg-white text-ink p-5">
              <p className="text-lg leading-snug [overflow-wrap:anywhere]">
                <span className="text-ink-soft">/verify/</span>
                7c9e6679-7425-40de-944b-e07fc1f90ae7
              </p>
              <p className="mt-4 flex flex-wrap gap-2 font-semibold">
                <span className="rounded-md bg-[#d8f3e7] px-2.5 py-1 text-[#0b5f43]">Valid</span>
                <span className="rounded-md bg-[#ffe9b3] px-2.5 py-1 text-[#6e4a00]">Expired</span>
                <span className="rounded-md bg-[#fbdcd6] px-2.5 py-1 text-[#96230f]">Revoked</span>
              </p>
            </div>
          </Guarantee>

          <Guarantee
            className="bg-rani"
            title="Use your voice without asking"
            body="Volunteers in Agnipariksha, our public test of Indian names, choose what can be published. Both boxes start empty, and anyone who leaves them that way is only ever counted in totals."
          >
            <div className="space-y-3 hand-drawn bg-white text-ink p-5 text-lg">
              <p className="flex items-center gap-3">
                <span className="size-5 shrink-0 rounded border-2 border-ink" />
                You can publish my name
              </p>
              <p className="flex items-center gap-3">
                <span className="size-5 shrink-0 rounded border-2 border-ink" />
                You can publish my recordings
              </p>
            </div>
          </Guarantee>
      </ul>
    </section>
  );
}
