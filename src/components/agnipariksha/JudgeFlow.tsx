"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { BackBar } from "@/components/app/BackBar";
import { NextStep } from "@/components/app/NextStep";
import { SCOREBOARD } from "@/components/app/platform-links";
import { useBackSteps } from "@/components/app/use-back-steps";
import type { JudgeItem } from "@/lib/agnipariksha/judge";
import type { AgniparikshaItemType } from "@/types/pramaan";
import { ClipButton } from "./ClipButton";
import { FixPicker } from "./FixPicker";
import { callJudge, messageOf } from "./judge-api";

const KIND: Record<AgniparikshaItemType, { title: string; yes: string }> = {
  own_name: { title: "Your name", yes: "That is my name" },
  surname: { title: "Your surname", yes: "That is my name" },
  parent_name: { title: "Your parent's name", yes: "That is the name" },
  hometown: { title: "Your hometown", yes: "That is the name" },
  college: { title: "Your college", yes: "That is the name" },
  address: { title: "Your address", yes: "That is right" },
};

/** Loads the clip with the private link. An <audio> tag cannot send headers. */
function useClip(token: string, resultId: string) {
  const [clip, setClip] = useState<{ url?: string; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let url: string | undefined;
    const stop = new AbortController();
    fetch(`/api/agnipariksha/audio/${resultId}`, {
      headers: { "x-judge-token": token },
      signal: stop.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("no clip");
        const blob = await res.blob();
        if (stop.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setClip({ url });
      })
      .catch(() => !stop.signal.aborted && setClip({ failed: true }));
    return () => {
      stop.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [token, resultId, attempt]);
  return {
    ...clip,
    retry: () => {
      setClip({});
      setAttempt((n) => n + 1);
    },
  };
}

function NameCard({
  token,
  lang,
  item,
  onChange,
  onNext,
}: {
  token: string;
  lang: string;
  item: JudgeItem;
  onChange: (change: Partial<JudgeItem>) => void;
  onNext: () => void;
}) {
  const clip = useClip(token, item.resultId);
  const [heard, setHeard] = useState(item.ownerPassed !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kind = KIND[item.itemType];
  const fixed = item.acceptedRespelling !== null;

  async function answer(passed: boolean) {
    setSaving(true);
    setError(null);
    try {
      await callJudge(token, "judge", { json: { resultId: item.resultId, passed } });
      onChange({ ownerPassed: passed });
      if (passed) onNext();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setSaving(false);
    }
  }

  const answerButton =
    "flex min-h-14 items-center justify-center gap-2 rounded-full border-2 px-5 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#2f44e0] disabled:border-[#d9deea] disabled:bg-transparent disabled:text-[#55506f]";

  return (
    <div className="fill grid content-start gap-x-14 lg:grid-cols-2 lg:items-center">
      <div>
      <p className="text-lg text-[#55506f]">{kind.title}</p>
      <h1 lang={lang} className="mt-1 text-[clamp(2.25rem,6vw,4.5rem)] font-bold leading-snug break-words">
        {item.expectedNative}
      </h1>
      <p className="mt-1 text-xl break-words">{item.expectedEn}</p>

      <div className="mt-6 min-h-16">
        {clip.url && <ClipButton large label="Listen" src={clip.url} onHeard={() => setHeard(true)} />}
        {!clip.url && !clip.failed && <p className="text-lg">Loading the sound…</p>}
        {clip.failed && (
          <button type="button" onClick={clip.retry} className="min-h-12 text-lg font-semibold underline">
            The sound did not load. Try again
          </button>
        )}
      </div>
      </div>

      <div>
      {fixed ? (
        <div className="mt-6">
          <p className="text-lg">
            You chose a better way to say it: <strong lang={lang}>{item.acceptedRespelling}</strong>
          </p>
          <button type="button" onClick={onNext} className="mt-3 min-h-12 text-lg font-semibold underline underline-offset-4">
            Next
          </button>
        </div>
      ) : (
        <>
          <p className="mt-6 text-lg">
            {item.ownerPassed !== null
              ? `You answered “${item.ownerPassed ? kind.yes : "Needs fix"}”. You can change it.`
              : heard
                ? "Did it say the name the way you say it?"
                : "Listen to the end first, then answer."}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={!heard || saving}
              onClick={() => answer(true)}
              className={`${answerButton} border-[#0b6f67] bg-[#0b6f67] text-white hover:bg-[#095a54]`}
            >
              <Check aria-hidden="true" className="size-6" />
              {kind.yes}
            </button>
            <button
              type="button"
              disabled={!heard || saving}
              onClick={() => answer(false)}
              className={`${answerButton} border-[#b93a20] bg-white text-[#b93a20] hover:bg-[#b93a20] hover:text-white`}
            >
              <X aria-hidden="true" className="size-6" />
              Needs fix
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 font-medium text-[#b93a20]">
          {error}
        </p>
      )}
      {item.ownerPassed === false && !fixed && (
        <FixPicker
          token={token}
          resultId={item.resultId}
          lang={lang}
          onAccepted={(respelling) => {
            onChange({ acceptedRespelling: respelling });
            onNext();
          }}
          onSkip={onNext}
        />
      )}
      </div>
    </div>
  );
}

export function JudgeFlow({
  token,
  lang,
  items: initial,
  waiting,
  letterTest,
}: {
  token: string;
  lang: string;
  items: JudgeItem[];
  waiting: number;
  /** Shown once there is no name left to listen to. */
  letterTest: ReactNode;
}) {
  const [items, setItems] = useState(initial);
  const [index, setIndex] = useState(() => {
    const first = initial.findIndex((item) => item.ownerPassed === null);
    return first === -1 ? initial.length : first;
  });

  useBackSteps(index, () => setIndex((now) => Math.max(0, now - 1)));

  if (initial.length === 0) {
    return (
      <>
        <h1 className="text-2xl font-bold">Your names are not ready yet</h1>
        <p className="mt-3 text-lg">We are still making the voice clips. Keep this link and come back later.</p>
        {letterTest}
      </>
    );
  }

  const item = items[index];
  const count = <span className="shrink-0 font-semibold">{item ? `Name ${index + 1} of ${items.length}` : "All done"}</span>;
  const right = items.filter((i) => i.ownerPassed === true).length;
  return (
    <>
      <nav aria-label="Names" className="mb-2 text-lg">
        {index > 0
          ? <BackBar back={{ label: KIND[items[index - 1]!.itemType].title, onBack: () => setIndex(index - 1) }}>{count}</BackBar>
          : <div className="flex min-h-11 items-center">{count}</div>}
      </nav>
      {item ? (
        <NameCard
          key={item.resultId}
          token={token}
          lang={lang}
          item={item}
          onChange={(change) =>
            setItems((now) => now.map((i) => (i.resultId === item.resultId ? { ...i, ...change } : i)))
          }
          // A slow reply must not move on from a card that is no longer open.
          onNext={() => setIndex((now) => (now === index ? index + 1 : now))}
        />
      ) : (
        <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
          <div>
          <h1 className="font-display text-5xl leading-tight">Thank you!</h1>
          <p className="mt-3 text-lg">
            It said {right} of {items.length} names the way you say them.
          </p>
          {waiting > 0 && (
            <p className="mt-2 text-lg">
              {waiting === 1 ? "1 more name is" : `${waiting} more names are`} not ready yet. Come back
              later with the same link.
            </p>
          )}
          {letterTest}
          </div>
          <div>
            <NextStep
              title="See where your answers go"
              text="They count towards a public score of how well AI handles Indian names."
              go={{ href: SCOREBOARD, label: "See the scores" }}
            />
          </div>
        </div>
      )}
    </>
  );
}
