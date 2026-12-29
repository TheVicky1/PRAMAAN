"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { backFrom, type Back } from "@/components/app/back";
import { BackBar, type StepBack } from "@/components/app/BackBar";
import { useBackSteps } from "@/components/app/use-back-steps";
import { PRIMARY } from "@/components/organiser/ui";
import { ParticipateError, call, form } from "@/components/participate/participate-api";
import { LINK, Notice } from "@/components/participate/ui";
import { useRequest } from "@/components/participate/use-request";
import { VOLUNTEER_ITEMS, type ItemSlot } from "@/lib/agnipariksha/items";
import { ConsentStep } from "./ConsentStep";
import { DoneStep } from "./DoneStep";
import { CONSENT_STEP, EMPTY_ANSWER, REVIEW_STEP, losesAnswers, toParts, withLanguage, type Answer, type Draft } from "./draft";
import { finishDraft, isFinished, loadDraft, saveDraft, sentLink } from "./draft-store";
import { ItemStep } from "./ItemStep";
import { ReviewStep } from "./ReviewStep";

const SAVE_AFTER_MS = 300;
const LEAVE = backFrom("/agnipariksha/submit");
const NAMES = VOLUNTEER_ITEMS.length;

/** The way back, and how many names are behind. Twelve numbered steps would not fit. */
function Page({ back, at, children }: { back: Back | StepBack; at?: number; children: ReactNode }) {
  return (
    <>
      <BackBar back={back}>
        {at !== undefined && (
          <div className="flex shrink-0 items-center gap-3 text-lg font-semibold">
            <span aria-hidden="true" className="h-3 w-24 overflow-hidden rounded-full border-2 border-ink bg-white sm:w-56">
              <span className="block h-full bg-signal" style={{ width: `${((at + 1) / NAMES) * 100}%` }} />
            </span>
            {at + 1} of {NAMES}
          </div>
        )}
      </BackBar>
      {children}
    </>
  );
}

export function SubmitFlow() {
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Unsent answers found on this phone. They may be someone else's, so they are not shown before asking. */
  const [found, setFound] = useState<Draft | null>(null);
  const [path, setPath] = useState<string | null>(null);
  /** Set when an answer was opened from the last check, so Next returns there. */
  const [checking, setChecking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const { busy, problem, retry, run, reset } = useRequest();
  /** What the phone already holds, so just looking at a tab never writes. */
  const stored = useRef<Draft | null>(null);

  useEffect(() => {
    const link = sentLink.read();
    if (link) return setPath(link);
    void loadDraft().then(setFound);
  }, []);

  useEffect(() => {
    if (!draft || path) return;
    const save = () => {
      if (stored.current === draft) return;
      stored.current = draft;
      void saveDraft(draft);
    };
    const timer = setTimeout(save, SAVE_AFTER_MS);
    // Phones may close a hidden page without another word.
    document.addEventListener("visibilitychange", save);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", save);
    };
  }, [draft, path]);

  /** One step back: from a name opened in the last check, that is the check. */
  const stepBack = () => {
    if (!draft || busy) return;
    reset();
    setClearing(false);
    setDraft({ ...draft, step: checking ? REVIEW_STEP : Math.max(CONSENT_STEP, draft.step - 1) });
    setChecking(false);
    window.scrollTo({ top: 0 });
  };
  useBackSteps(path || !draft ? 0 : checking ? REVIEW_STEP + 2 : draft.step + 1, stepBack);

  const startOver = () => {
    reset();
    const key = (draft ?? found)?.key;
    if (key) void finishDraft(key);
    sentLink.write(null);
    setDraft(null);
    setFound(null);
    setPath(null);
    setChecking(false);
    setClearing(false);
    window.scrollTo({ top: 0 });
  };

  if (path) return <Page back={LEAVE}><DoneStep path={path} onAnother={startOver} /></Page>;

  if (found && !draft) {
    return (
      <Page back={LEAVE}>
      <div className="fill flex max-w-3xl flex-col justify-center gap-6">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight">Someone started on this phone</h1>
        <p className="text-xl leading-snug">There are answers here that were not sent yet. If they are yours, you can go on from where you stopped.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => { stored.current = found; setDraft(found); }} className={PRIMARY}>They are mine, go on</button>
          <button type="button" onClick={startOver} className={LINK}>Delete them and start new</button>
        </div>
      </div>
      </Page>
    );
  }

  if (!draft || draft.step === CONSENT_STEP) {
    return (
      <Page back={checking ? { label: "Your answers", onBack: stepBack } : LEAVE}>
      <ConsentStep
        start={draft ?? { agreed: false, consentPublishName: false, consentPublishAudio: false, language: null }}
        losesAnswers={(language) => draft !== null && losesAnswers(draft, language)}
        onStart={(consent, language) => {
          const base: Draft = draft ?? { ...consent, key: crypto.randomUUID(), language, answers: {}, step: 0, savedAt: 0 };
          const changed = base.language !== language;
          setDraft({ ...withLanguage(base, language), ...consent, step: checking && !changed ? REVIEW_STEP : 0 });
          setChecking(false);
        }}
      />
      </Page>
    );
  }

  const open = (step: number) => {
    reset();
    setDraft({ ...draft, step });
  };

  if (busy) {
    return (
      <div role="status" className="fill flex flex-col justify-center">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-tight">Sending your names</h1>
        <p className="mt-4 text-xl leading-snug">Keep this page open. On a slow connection it can take a minute.</p>
        <div aria-hidden="true" className="mt-8 h-7 animate-pulse bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x motion-reduce:animate-none" />
      </div>
    );
  }

  if (draft.step >= REVIEW_STEP) {
    const send = () =>
      run(
        async (signal) => {
          if (await isFinished(draft.key)) {
            throw new ParticipateError("These answers were already sent or deleted in another tab. Reload this page to start again.", "FINISHED", 409);
          }
          return call<{ judgePath: string }>("/api/agnipariksha/submit", form(toParts(draft)), signal);
        },
        ({ judgePath }) => {
          sentLink.write(judgePath);
          setPath(judgePath);
          setDraft(null);
          setFound(null);
          setChecking(false);
          void finishDraft(draft.key);
        }
      );
    return (
      <Page back={{ label: VOLUNTEER_ITEMS[NAMES - 1]!.title, onBack: stepBack }}>
      <div className="fill flex flex-col gap-6">
        {problem && <Notice action={problem.canRetry && retry ? { label: "Send again", onClick: retry } : undefined}>{problem.message}</Notice>}
        {clearing && <Notice action={{ label: "Yes, delete them", onClick: startOver }}>This deletes all your answers and recordings from this phone.</Notice>}
        <ReviewStep
          draft={draft}
          onOpen={(step) => { setChecking(true); setClearing(false); open(step); }}
          onSend={send}
          onClear={() => { setClearing(true); window.scrollTo({ top: 0 }); }}
        />
      </div>
      </Page>
    );
  }

  const { slot } = VOLUNTEER_ITEMS[draft.step];
  const setAnswer = (change: Partial<Answer>) =>
    setDraft((now) => now && { ...now, answers: { ...now.answers, [slot]: { ...EMPTY_ANSWER, ...now.answers[slot], ...change } } });
  const forward = (answers: Partial<Record<ItemSlot, Answer>>) => {
    setDraft({ ...draft, answers, step: checking ? REVIEW_STEP : draft.step + 1 });
    setChecking(false);
  };
  return (
    <Page at={draft.step} back={{ label: checking ? "Your answers" : draft.step === 0 ? "Start" : VOLUNTEER_ITEMS[draft.step - 1]!.title, onBack: stepBack }}>
    <ItemStep
      key={slot}
      index={draft.step}
      language={draft.language}
      answer={draft.answers[slot] ?? EMPTY_ANSWER}
      onChange={setAnswer}
      onNext={() => forward(draft.answers)}
      onSkip={() => {
        const rest = { ...draft.answers };
        delete rest[slot];
        forward(rest);
      }}
    />
    </Page>
  );
}
