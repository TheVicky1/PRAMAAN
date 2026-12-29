"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { QueueOutline } from "@/components/app/Outlines";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE, type CardRecord } from "@/types/pramaan";
import { listCards, setCardStatus, toApiError, OrganiserApiError, type CardAction } from "./organiser-api";
import { detailsInOrder, fieldLabel } from "./badge-designs";
import { ACTIONS, QUEUES, describeMatch, firstQueue, groupCards, mergeCards, type MatchTone, type QueueId } from "./review-model";
import { FOCUS, PRIMARY, Problem } from "./ui";

const REFRESH_MS = 15_000;

const TONES: Record<MatchTone, string> = {
  good: "bg-[#dff3e4] text-[#14532d]",
  check: "bg-[#fdeebf] text-[#5c3d00]",
  bad: "bg-[#fbdcd5] text-[#7c1d0d]",
  none: "bg-mist text-ink-soft",
};

export function CardRow({ card, queue, busy, onAct, order = [] }: {
  card: CardRecord;
  /** The event's details, in the order the badge shows them. */
  order?: readonly string[];
  queue: QueueId;
  busy: boolean;
  onAct: (card: CardRecord, action: CardAction) => void;
}) {
  const match = describeMatch(card.prismConfidence);
  const fields = detailsInOrder(card.fields, order);
  return (
    <li aria-busy={busy} className="grid gap-x-8 gap-y-4 border-b-2 border-line px-5 py-5 last:border-b-0 sm:px-7 md:grid-cols-[1fr_auto] md:items-center">
      <div className="min-w-0">
        <h3 className="flex flex-wrap items-baseline gap-x-3 leading-snug wrap-anywhere">
          <span className="text-xl font-semibold">{card.fullNameEn}</span>
          {card.fullNameNative !== card.fullNameEn && <span lang={htmlLang(card.languageCode)} className="font-native text-xl">{card.fullNameNative}</span>}
        </h3>
        <p className="mt-1 text-ink-soft wrap-anywhere">
          {[LANGUAGE_BY_CODE[card.languageCode]?.englishName ?? card.languageCode, ...fields.map(([key, value]) => `${fieldLabel(key)}: ${value}`)].join(", ")}
        </p>
        <p className="mt-2.5 flex flex-wrap gap-2">
          <span className={`rounded-md px-2.5 py-0.5 font-medium ${TONES[match.tone]}`}>{match.label}</span>
          {card.status === "expired" && <span className={`rounded-md px-2.5 py-0.5 font-medium ${TONES.none}`}>Expired</span>}
        </p>
        {card.flagReasons.length > 0 && (
          <ul aria-label="Why it was flagged" className="mt-3 list-disc space-y-1 pl-5 leading-snug marker:text-geru wrap-anywhere">
            {card.flagReasons.map((reason, index) => <li key={index}>{reason}</li>)}
          </ul>
        )}
      </div>
      {/* Each action keeps its place in every list, so a thumb always finds it. */}
      <div className="grid grid-cols-2 gap-2.5 md:w-80">
        {ACTIONS[queue].map(({ action, label }) => (
          <button
            key={action}
            type="button"
            disabled={busy}
            aria-label={`${label} ${card.fullNameEn}`}
            onClick={() => onAct(card, action)}
            className={`hand-drawn min-h-12 px-2 py-1.5 text-lg font-semibold disabled:cursor-progress disabled:opacity-60 ${FOCUS} ${
              action === "approve" ? "col-start-1 bg-peacock text-white hover:bg-ink" : "col-start-2 bg-white text-ink hover:bg-[#fbdcd5]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}

export function ReviewQueue({ eventId, fields = [], onWaiting }: {
  eventId: string;
  fields?: readonly string[];
  /** Told how many badges still wait, each time that changes. */
  onWaiting?: (count: number) => void;
}) {
  const [cards, setCards] = useState<CardRecord[] | null>(null);
  const [chosen, setChosen] = useState<QueueId | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [loadError, setLoadError] = useState<OrganiserApiError | null>(null);
  /** Kept apart from loading, so the next refresh doesn't hide a failed approval. */
  const [actionError, setActionError] = useState<OrganiserApiError | null>(null);
  const [message, setMessage] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  /** Cards with a request running. Checked straight away, before React re-renders the buttons. */
  const running = useRef(new Set<string>());
  /** Goes up with every action, so a refresh that started earlier can't undo it on screen. */
  const actions = useRef(0);

  const load = useCallback(async () => {
    const startedAt = actions.current;
    try {
      const latest = await listCards(eventId);
      if (actions.current !== startedAt) return;
      setCards((shown) => mergeCards(shown ?? [], latest));
      setChosen((current) => current ?? firstQueue(latest));
      setLoadError(null);
    } catch (cause) {
      setLoadError(toApiError(cause));
    }
  }, [eventId]);

  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible" && running.current.size === 0) void load();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const waiting = cards && cards.filter(({ status }) => status === "flagged" || status === "pending").length;
  useEffect(() => {
    if (waiting !== null) onWaiting?.(waiting);
  }, [waiting, onWaiting]);

  async function act(card: CardRecord, action: CardAction) {
    if (running.current.has(card.id)) return;
    running.current.add(card.id);
    actions.current++;
    setBusy(new Set(running.current));
    setMessage("");
    setActionError(null);
    try {
      const updated = await setCardStatus(card.id, action);
      setCards((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? null);
      setMessage(`${updated.fullNameEn} is now ${updated.status}.`);
      // The row has left this tab and taken the focused button with it.
      panelRef.current?.focus({ preventScroll: true });
    } catch (cause) {
      const { message: reason, status, code } = toApiError(cause);
      setActionError(new OrganiserApiError(`${card.fullNameEn} was not ${action === "approve" ? "approved" : "revoked"}. ${reason}`, status, code));
    } finally {
      actions.current++;
      running.current.delete(card.id);
      setBusy(new Set(running.current));
    }
  }

  if (!cards || !chosen) {
    return loadError ? <Problem error={loadError} onRetry={load} /> : <QueueOutline />;
  }

  const groups = groupCards(cards);
  const queue = chosen;
  const current = QUEUES.find(({ id }) => id === queue)!;

  /** The other list with badges to check, once this one is done. */
  const more = groups[queue].length === 0 ? QUEUES.find(({ id }) => (id === "flagged" || id === "pending") && groups[id].length > 0) : undefined;

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const index = QUEUES.findIndex(({ id }) => id === queue);
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: QUEUES.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = QUEUES[(target + QUEUES.length) % QUEUES.length].id;
    setChosen(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <div className="flex grow flex-col">
      <div role="tablist" aria-label="Card status" onKeyDown={moveTab} className="flex flex-wrap gap-1.5 sm:gap-2">
        {QUEUES.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={queue === id}
            aria-controls="queue-panel"
            tabIndex={queue === id ? 0 : -1}
            onClick={() => setChosen(id)}
            className={`rounded-lg border-2 border-ink/30 px-2 py-1.5 font-semibold hover:border-ink sm:px-3.5 sm:text-lg aria-selected:border-ink aria-selected:bg-ink aria-selected:text-white ${FOCUS}`}
          >
            {label} <span className="tabular-nums">{groups[id].length}</span>
          </button>
        ))}
      </div>
      <p role="status" className="my-2 min-h-7 text-lg font-medium text-peacock">{message}</p>
      <div className="space-y-3 has-[>*]:mb-3">
        <Problem error={actionError} />
        <Problem error={loadError} onRetry={load} />
      </div>
      <div ref={panelRef} id="queue-panel" role="tabpanel" aria-labelledby={`tab-${queue}`} tabIndex={-1} className={`hand-drawn flex grow flex-col overflow-hidden bg-white ${FOCUS}`}>
        {groups[queue].length === 0 ? (
          <div className="m-auto max-w-[48ch] px-5 py-10 text-center text-xl leading-snug sm:px-7">
            <p className="text-ink-soft">{current.empty}</p>
            {more && <button type="button" onClick={() => setChosen(more.id)} className={`mt-5 ${PRIMARY}`}>See {groups[more.id].length} {more.label.toLowerCase()}</button>}
          </div>
        ) : (
          <ul>
            {groups[queue].map((card) => (
              <CardRow key={card.id} card={card} queue={queue} order={fields} busy={busy.has(card.id)} onAct={act} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
