import Image from "next/image";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/organiser/ui";

/** For a page that has only one thing to say, such as an error. Fills the screen, so it never looks half loaded. */
export function FullMessage({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <section className="fill hand-drawn grid overflow-hidden bg-white lg:grid-cols-[2fr_3fr]">
      <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
        <PageTitle>{title}</PageTitle>
        <p className="mt-4 max-w-[40ch] text-xl leading-normal text-ink-soft">{text}</p>
        {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
      </div>
      <div className="relative min-h-52 border-ink max-lg:order-first max-lg:border-b-[2.5px] lg:border-l-[2.5px]">
        <Image src="/art/campus-queue.webp" alt="" fill sizes="(min-width: 1024px) 60vw, 95vw" quality={90} priority className="object-cover" />
      </div>
    </section>
  );
}
