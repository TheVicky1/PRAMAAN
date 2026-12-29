"use client";

import { useEffect, useRef, useState } from "react";
import { knownLanguage, pickedLanguage } from "@/components/app/language";
import { giveToBadge, handoffFor, type Handoff } from "@/components/post/visit-store";
import type { PublicEvent } from "@/lib/events/public-event";
import { claims } from "@/components/participant/claims";
import type { LanguageCode } from "@/types/pramaan";
import { BackBar } from "@/components/app/BackBar";
import { StepBar } from "@/components/app/StepBar";
import { useBackSteps } from "@/components/app/use-back-steps";
import { CheckStep, type CheckMode } from "./CheckStep";
import { afterCorrection, afterTyping, detailFields, fromDocument, fromVoice, savedBadge, savedCaptions, shownCard, type Draft } from "./flow";
import { forgetBadge } from "./forget";
import { LanguageStep } from "./LanguageStep";
import { prepareLetter } from "./letter";
import { confirmCard, getReadBack, sendCorrection, sendDocument, sendName, sendVoice } from "./participate-api";
import { SentStep } from "./SentStep";
import { SpeakStep } from "./SpeakStep";
import { LINK, Notice, StepTitle } from "./ui";
import { usePlayer } from "./use-player";
import { useRequest } from "./use-request";

const STEP_NAME = { language: "Language", speak: "Speak", check: "Check" } as const;

export function ParticipantFlow({ event, origin }: {
  event: PublicEvent;
  /** The site's public address, for the QR code and shared links. */
  origin: string;
}) {
  const fixedLanguage = event.themeConfig.language ?? null;
  const [language, setLanguage] = useState<LanguageCode | null>(fixedLanguage);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sent, setSent] = useState<{ cardId: string; sentEarlier: boolean; justSent: boolean } | null>(null);
  const player = usePlayer();
  const { busy, problem, retry, run, reset } = useRequest();
  const [ready, setReady] = useState(false);
  /** An earlier step they went back to. The badge they have so far is kept. */
  const [earlier, setEarlier] = useState<"language" | "speak" | null>(null);
  const [mode, setMode] = useState<CheckMode>("check");
  /** The post this name came from. It joins the badge once the badge is sent. */
  const [cameFrom, setCameFrom] = useState<Handoff | null>(null);
  /** False when they said it here after all, for example because the name could not be sent. */
  const [nameFromPost, setNameFromPost] = useState(false);
  const startFrom = (given: Handoff) => {
    setCameFrom(given);
    run(
      (signal) => sendName({ eventId: event.id, languageCode: fixedLanguage ?? given.languageCode }, given, signal),
      (reply) => { setNameFromPost(true); show(fromVoice(reply)); }
    );
  };

  // The phone's memory is only readable after the page has loaded.
  useEffect(() => {
    const cardId = savedBadge.read(event.id);
    if (cardId) setSent({ cardId, sentEarlier: false, justSent: false });
    else {
      const given = handoffFor(event.id);
      setLanguage(fixedLanguage ?? given?.languageCode ?? knownLanguage());
      if (given) startFrom(given);
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [event.id]);

  const sound = useRef<AbortController | null>(null);
  const [loadingSound, setLoadingSound] = useState(false);
  const [soundFailed, setSoundFailed] = useState(false);
  useEffect(() => () => sound.current?.abort(), []);

  /** Also stops a sound that is still on its way, so it can't start over a recording. */
  const hush = () => {
    sound.current?.abort();
    setLoadingSound(false);
    setSoundFailed(false);
    player.stop();
  };
  const hear = (current: Draft) => {
    if (current.readBackAudio) return player.play(current.readBackAudio);
    const token = current.readBackToken;
    if (!token) return;
    hush();
    const request = new AbortController();
    sound.current = request;
    setLoadingSound(true);
    getReadBack(token, request.signal).then(
      ({ audioBase64 }) => {
        if (request.signal.aborted) return;
        setLoadingSound(false);
        setDraft((now) => (now?.readBackToken === token ? { ...now, readBackAudio: audioBase64 } : now));
        player.play(audioBase64);
      },
      () => {
        if (request.signal.aborted) return;
        setLoadingSound(false);
        setSoundFailed(true);
      }
    );
  };
  const show = (next: Draft) => {
    setDraft(next);
    setEarlier(null);
    setMode("check");
    hear(next);
  };
  const restart = () => {
    hush();
    reset();
    setDraft(null);
    setEarlier(null);
    setMode("check");
    setCameFrom(null);
    setNameFromPost(false);
  };

  const pickLanguage = (next: LanguageCode) => {
    pickedLanguage.write(next);
    reset();
    setLanguage(next);
    setEarlier(draft ? "speak" : null);
  };

  const step = !language || earlier === "language" ? "language" : !draft || earlier === "speak" ? "speak" : "check";
  const steps = fixedLanguage ? (["speak", "check"] as const) : (["language", "speak", "check"] as const);
  const at = (steps as readonly string[]).indexOf(step);
  const stepBack = () => {
    hush();
    reset();
    // Stopping what is being sent already is a step back.
    if (busy) return;
    if (step === "check" && mode !== "check") setMode("check");
    else if (step === "check") setEarlier("speak");
    else if (step === "speak" && !fixedLanguage) setEarlier("language");
  };
  // Once the badge is sent there is nothing to go back to: it must not be sent twice.
  useBackSteps(sent ? 0 : at + (step === "check" && mode !== "check" ? 1 : 0) + (busy ? 1 : 0), stepBack, ready);
  /** Forward again to the badge they already have, in the language it was made in. */
  const toBadge = draft && (() => {
    setLanguage(fixedLanguage ?? draft.card.languageCode);
    setEarlier(null);
  });
  const eventPage = { href: `/event/${event.id}`, label: event.name };
  const bar = (
    <StepBar
      steps={[...steps.map((one) => STEP_NAME[one]), "Sent"]}
      at={at}
      back={
        busy ? { label: "Cancel", onBack: stepBack }
        : step === "check" && mode !== "check" ? { label: "Your badge", onBack: stepBack }
        : at > 0 ? { label: STEP_NAME[steps[at - 1]!], onBack: stepBack }
        : eventPage
      }
    />
  );

  if (sent) {
    const another = () => {
      forgetBadge(event.id, sent.cardId);
      restart();
      setSent(null);
      setLanguage(fixedLanguage ?? knownLanguage());
    };
    return <><BackBar back={eventPage} /><SentStep key={sent.cardId} event={event} origin={origin} {...sent} onAnother={another} /></>;
  }

  if (!language || (step === "language" && !busy)) {
    return <>{bar}<LanguageStep eventName={event.name} hostName={event.themeConfig.hostName} ready={ready} chosen={language} onChoose={pickLanguage} /></>;
  }

  const where = { eventId: event.id, languageCode: language };
  /** `onto` is the badge the letter is compared with. Null when the letter makes the badge. */
  const sendLetter = (file: File, onto: Draft | null) => {
    hush();
    run(
      async (signal) => sendDocument(where, await prepareLetter(file), onto && shownCard(onto), signal),
      (reply) => { setNameFromPost(false); show(fromDocument(reply, onto !== null)); }
    );
  };
  const confirm = (current: Draft) => {
    hush();
    run(
      (signal) => confirmCard({ eventId: event.id, draftToken: current.token, edits: current.edits }, signal),
      ({ cardId, sentEarlier, claimToken }) => {
        savedBadge.write(event.id, cardId);
        savedCaptions.write(cardId, current.captions);
        if (claimToken) claims.write(cardId, { token: claimToken });
        // Someone else may have spoken instead, and then the post is not theirs.
        const same = cameFrom?.fullNameEn.trim().toLowerCase() === shownCard(current).fullNameEn.trim().toLowerCase();
        if (cameFrom && (nameFromPost || same)) giveToBadge(cameFrom.from, cardId);
        setSent({ cardId, sentEarlier, justSent: true });
      }
    );
  };

  if (busy) {
    return (
      <>
      {bar}
      <div role="status" className="fill flex flex-col items-center justify-center text-center">
        <StepTitle id="working" language={language} />
        <p className="mt-4 text-xl leading-snug">This can take a few seconds. Keep this page open.</p>
        <div aria-hidden="true" className="mt-8 h-7 w-full max-w-2xl animate-pulse bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x motion-reduce:animate-none" />
        <button type="button" onClick={reset} className={`mt-6 ${LINK}`}>Cancel</button>
      </div>
      </>
    );
  }

  return (
    <>
      {bar}
      {problem && (
        <div className="mb-4">
        <Notice
          action={
            problem.mustRestart ? { label: "Start again", onClick: restart }
            : problem.canRetry && retry ? { label: "Send again", onClick: retry }
            : undefined
          }
        >
          {problem.message}
        </Notice>
        </div>
      )}
      {draft && step === "check" ? (
        <CheckStep
          key={draft.token}
          mode={mode}
          onMode={setMode}
          event={event}
          draft={draft}
          fromPost={nameFromPost}
          playing={player.playing}
          loadingSound={loadingSound}
          soundFailed={soundFailed}
          onHear={() => {
            if (player.playing) return player.stop();
            // The sound may come after the tap is over, and phones only allow it if the tap started one.
            if (!draft.readBackAudio) player.unlock();
            hear(draft);
          }}
          onTap={player.unlock}
          onChange={() => { hush(); reset(); }}
          onConfirm={() => confirm(draft)}
          onCorrection={(audio) => run((signal) => sendCorrection(where, audio, draft.token, draft.edits, signal), (reply) => show(afterCorrection(draft, reply)))}
          onType={(edits) => { hush(); setDraft(afterTyping(draft, edits)); }}
          onLetter={(file) => sendLetter(file, draft)}
          onRestart={restart}
        />
      ) : (
          <SpeakStep
            eventName={event.name}
            hostName={event.themeConfig.hostName}
            language={language}
            details={detailFields(event.themeConfig.fields)}
            onTap={player.unlock}
            onRecorded={(audio) => run((signal) => sendVoice(where, audio, signal), (reply) => { setNameFromPost(false); show(fromVoice(reply)); })}
            onLetter={(file) => sendLetter(file, null)}
            onKeep={toBadge}
            onLanguage={fixedLanguage ? undefined : pickLanguage}
          />
      )}
    </>
  );
}
