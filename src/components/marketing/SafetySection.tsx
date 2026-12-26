import { Check, FileText, X } from "lucide-react";
import Image from "next/image";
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
    <li className={`flex flex-col hand-drawn justify-between gap-8 p-6 sm:p-9 ${className}`}>
      <div>
        <h3 className="font-display text-[1.75rem] leading-tight sm:text-[2.1rem]">
          {title}
        </h3>
        <p className="mt-3 max-w-[48ch] text-lg leading-relaxed">{body}</p>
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
      className="bg-paper font-brand text-ink"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-12">
          <h2
            id="safety-heading"
            className="font-display text-[2.6rem] leading-[1.08] text-balance sm:text-6xl lg:col-span-5"
          >
            Four things PRAMAAN will not do
          </h2>
          <Image
            src="/art/campus-lanyards.webp"
            alt="Engraved drawing of lanyards and name badges on a registration counter, beside a microphone, a laptop and a badge printer"
            width={1728}
            height={1104}
            sizes="(min-width: 1024px) 640px, 100vw"
            className="hand-drawn w-full lg:col-span-7"
          />
        </div>

        <ul className="mt-12 grid gap-4 lg:grid-cols-12">
          <Guarantee
            className="bg-ink text-white lg:col-span-7"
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
            className="bg-signal lg:col-span-5"
            title="Keep your documents"
            body="An uploaded letter is deleted as soon as its details are read. Only the badge details are saved."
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
            className="bg-peacock text-white lg:col-span-5"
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
            className="bg-rani lg:col-span-7"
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
      </div>
    </section>
  );
}
