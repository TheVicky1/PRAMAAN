import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { PLATFORM_LINKS } from "@/components/app/platform-links";

export default function PlatformStartPage() {
  return (
    <>
      <h1 className="font-display text-5xl">Where to start</h1>
      <ul className="mt-8 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {PLATFORM_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex items-center justify-between gap-6 px-6 py-6 hover:bg-signal/15 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-cobalt"
            >
              <span>
                <span className="block text-xl font-semibold">{link.label}</span>
                <span className="mt-1 block text-lg text-ink-soft">{link.summary}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
