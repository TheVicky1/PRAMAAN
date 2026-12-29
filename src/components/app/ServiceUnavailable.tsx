import Link from "next/link";
import { PRIMARY } from "@/components/organiser/ui";

export function ServiceUnavailable({
  title = "This page can’t be loaded right now",
  detail = "The badge service is temporarily unreachable. Please try again in a moment.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <section className="mx-auto max-w-2xl py-8">
      <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight text-ink">
        {title}
      </h1>
      <p className="mt-4 max-w-[44ch] text-xl leading-normal text-ink-soft">
        {detail}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/app" className={PRIMARY}>
          Go to the start page
        </Link>
      </div>
    </section>
  );
}
