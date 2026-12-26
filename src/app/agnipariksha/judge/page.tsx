import type { Metadata } from "next";
import { JudgeFlow } from "@/components/agnipariksha/JudgeFlow";
import { LetterCheck } from "@/components/agnipariksha/LetterCheck";
import { BadLink, PageFrame } from "@/components/agnipariksha/PageFrame";
import { loadJudgeSession } from "@/lib/agnipariksha/judge";
import { verifyJudgeToken } from "@/lib/agnipariksha/judge-link";
import { loadLetter } from "@/lib/agnipariksha/read";

export const dynamic = "force-dynamic";

// The link is private: keep it out of search and out of the Referer header.
export const metadata: Metadata = {
  title: "Listen to your name | Agnipariksha",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function JudgePage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : "";
  const volunteerId = verifyJudgeToken(token);
  if (!volunteerId) return <BadLink />;
  const [session, letter] = await Promise.all([loadJudgeSession(volunteerId), loadLetter(volunteerId)]);
  if (!session || !letter) return <BadLink />;
  return (
    <PageFrame>
      <JudgeFlow
        token={token}
        lang={session.languageCode}
        items={session.items}
        waiting={session.waiting}
        letterTest={<LetterCheck token={token} done={letter.fields.every((f) => f.done)} />}
      />
    </PageFrame>
  );
}
