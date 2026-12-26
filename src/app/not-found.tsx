import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";

export const metadata: Metadata = {
  title: "Page not found | PRAMAAN",
};

export default function NotFound() {
  return (
    <AppShell>
      <div className="grid items-center gap-8 lg:grid-cols-[2fr_3fr] lg:gap-12">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,6vw,4rem)] leading-tight">This page isn&rsquo;t here</h1>
          <p className="mt-4 max-w-[36ch] text-xl leading-normal text-ink-soft">
            The link may be mistyped, or the page may not be open yet.
          </p>
          <Link
            href="/app"
            className="hand-drawn mt-7 inline-block bg-ink px-6 py-2.5 text-lg font-semibold text-white hover:bg-geru focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt"
          >
            Go to the start page
          </Link>
        </div>
        <Image
          src="/art/campus-queue.webp"
          alt=""
          width={1400}
          height={700}
          sizes="(min-width: 1152px) 640px, (min-width: 1024px) 58vw, 95vw"
          quality={90}
          priority
          className="hand-drawn w-full"
        />
      </div>
    </AppShell>
  );
}
