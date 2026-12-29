import Link from "next/link";
import { FOCUS, PRIMARY } from "@/components/organiser/ui";

interface Way {
  href: string;
  label: string;
}

/** The end of one thing is the start of the next, so no page is a dead end. */
export function NextStep({ title, text, go, or }: { title: string; text: string; go: Way; or?: Way }) {
  return (
    <section className="hand-drawn bg-white p-5 text-ink sm:p-7 print:hidden">
      <h2 className="font-display text-3xl leading-tight">{title}</h2>
      <p className="mt-2 max-w-[52ch] text-lg leading-snug">{text}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href={go.href} className={PRIMARY}>{go.label}</Link>
        {or && <Link href={or.href} className={`rounded-sm py-1.5 text-lg font-semibold underline underline-offset-4 ${FOCUS}`}>{or.label}</Link>}
      </div>
    </section>
  );
}
