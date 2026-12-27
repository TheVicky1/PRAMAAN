"use client";

import { useEffect, useState } from "react";
import type { PublicEvent } from "@/lib/events/public-event";
import type { LanguageCode } from "@/types/pramaan";
import { CheckStep } from "./CheckStep";
import { afterCorrection, afterTyping, detailFields, fromDocument, fromVoice, savedBadge, savedCaptions, shownCard, type Draft } from "./flow";
import { LanguageStep } from "./LanguageStep";
import { prepareLetter } from "./letter";
import { confirmCard, sendCorrection, sendDocument, sendVoice } from "./participate-api";
import { SentStep } from "./SentStep";
import { SpeakStep } from "./SpeakStep";
import { LINK, Notice, StepTitle } from "./ui";
import { usePlayer } from "./use-player";
import { useRequest } from "./use-request";

export function ParticipantFlow({ event, origin }: {
  event: PublicEvent;
  /** The site's public address, for the QR code and shared links. */
  origin: string;
}) {
  const fixedLanguage = event.themeConfig.language ?? null;
  const [language, setLanguage] = useState<LanguageCode | null>(fixedLanguage);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sent, setSent] = useState<{ cardId: string; sentEarlier: boolean } | null>(null);
  const player = usePlayer();
  const { busy, problem, retry, run, reset } = useRequest();

  // The phone's memory is only readable after the page has loaded.
  useEffect(() => {
    const cardId = savedBadge.read(event.id);
    if (cardId) setSent({ cardId, sentEarlier: false });
  }, [event.id]);

  const show = (next: Draft) => {
    setDraft(next);
    if (next.readBackAudio) player.play(next.readBackAudio);
  };
  const restart = () => {
    player.stop();
    reset();
    setDraft(null);
  };

  if (sent) {
    const another = () => {
      savedBadge.write(event.id, null);
      savedCaptions.write(sent.cardId, null);
      restart();
      setSent(null);
      setLanguage(fixedLanguage);
    };
    return <SentStep key={sent.cardId} event={event} origin={origin} {...sent} onAnother={another} />;
  }

  if (!language) {
    return <LanguageStep eventName={event.name} hostName={event.themeConfig.hostName} onChoose={setLanguage} />;
  }

  const where = { eventId: event.id, languageCode: language };
  const sendLetter = (file: File) =>
    run(
      async (signal) => sendDocument(where, await prepareLetter(file), draft && shownCard(draft), signal),
      (reply) => show(fromDocument(reply))
    );
  const confirm = (current: Draft) => {
    player.stop();
    run(
      (signal) => confirmCard({ eventId: event.id, draftToken: current.token, edits: current.edits }, signal),
      ({ cardId, sentEarlier }) => {
        savedBadge.write(event.id, cardId);
        savedCaptions.write(cardId, current.captions);
        setSent({ cardId, sentEarlier });
      }
    );
  };

  if (busy) {
    return (
      <div role="status">
        <StepTitle id="working" language={language} />
        <p className="mt-4 text-xl leading-snug">This can take a few seconds. Keep this page open.</p>
        <div aria-hidden="true" className="mt-8 h-7 animate-pulse bg-[url(/art/border.svg)] bg-[length:33.6px_28px] bg-repeat-x motion-reduce:animate-none" />
        <button type="button" onClick={reset} className={`mt-6 ${LINK}`}>Cancel</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {problem && (
        <Notice
          action={
            problem.mustRestart ? { label: "Start again", onClick: restart }
            : problem.canRetry && retry ? { label: "Send again", onClick: retry }
            : undefined
          }
        >
          {problem.message}
        </Notice>
      )}
      {draft ? (
        <CheckStep
          key={draft.token}
          event={event}
          draft={draft}
          playing={player.playing}
          onHear={() => (player.playing || !draft.readBackAudio ? player.stop() : player.play(draft.readBackAudio))}
          onTap={player.unlock}
          onChange={reset}
          onConfirm={() => confirm(draft)}
          onCorrection={(audio) => run((signal) => sendCorrection(where, audio, draft.token, draft.edits, signal), (reply) => show(afterCorrection(draft, reply)))}
          onType={(edits) => { player.stop(); setDraft(afterTyping(draft, edits)); }}
          onLetter={sendLetter}
          onRestart={restart}
        />
      ) : (
        <div className="mx-auto max-w-lg">
          <SpeakStep
            language={language}
            details={detailFields(event.themeConfig.fields)}
            onTap={player.unlock}
            onRecorded={(audio) => run((signal) => sendVoice(where, audio, signal), (reply) => show(fromVoice(reply)))}
            onLetter={sendLetter}
            onChangeLanguage={fixedLanguage ? undefined : () => { reset(); setLanguage(null); }}
          />
        </div>
      )}
    </div>
  );
}
