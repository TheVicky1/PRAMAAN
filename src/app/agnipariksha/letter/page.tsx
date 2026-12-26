import type { Metadata } from "next";
import { BadLink } from "@/components/agnipariksha/PageFrame";
import { verifyJudgeToken } from "@/lib/agnipariksha/judge-link";
import { letterLabel, loadLetter } from "@/lib/agnipariksha/read";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your letter | Agnipariksha",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Plain page to print or photograph. Document AI looks for these labels. */
export default async function LetterPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { t } = await searchParams;
  const volunteerId = verifyJudgeToken(typeof t === "string" ? t : "");
  const letter = volunteerId ? await loadLetter(volunteerId) : null;
  if (!letter) return <BadLink />;
  return (
    <main className="min-h-dvh bg-white px-6 py-10 text-black">
      <h1 className="text-2xl font-bold">Name test letter</h1>
      <p className="mt-1">This is only a test page. It is not an official document.</p>
      <dl className="mt-8 max-w-2xl space-y-6 text-2xl">
        {letter.fields.map((f) => (
          <div key={f.field}>
            <dt className="text-lg">{letterLabel(f.field)}:</dt>
            <dd lang={letter.languageCode} className="font-medium break-words">
              {f.expectedNative}
            </dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
