"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { me, useMe } from "@/components/app/me";
import { NextStep } from "@/components/app/NextStep";
import { SiteHeader } from "@/components/app/SiteHeader";
import { FIRST_BADGE } from "@/components/app/platform-links";
import { SECONDARY } from "@/components/organiser/ui";
import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import { getReadBack, toProblem } from "@/components/participate/participate-api";
import { usePlayer } from "@/components/participate/use-player";
import { eventLink } from "@/lib/events/links";
import type { PublicEvent } from "@/lib/events/public-event";
import { fixName, ownSpelling, spellings, type SpokenName } from "@/lib/post/names";
import { ANGLES, ANSWER_LIMIT, readyPost, type Angle, type Platform, type Voice } from "@/lib/post/posts";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/types/pramaan";
import { hear, hearFirst, write, writeName } from "./api";
import { ChooseStep } from "./ChooseStep";
import { step as addStep, undo, type PictureFacts } from "./design";
import { FinishStep } from "./FinishStep";
import { draftKey, firstDraft, forgetVisit, ownEvent, saveVisit, savedVisit, type Drafts, type Made, type Saved } from "./made";
import { QuestionStep } from "./QuestionStep";
import { TalkStep } from "./TalkStep";

const COLOUR = { talk: "bg-signal text-ink", question: "bg-rani text-ink", choose: "bg-night text-white", finish: "bg-paper text-ink" } as const;

/** The whole visit: talk, one question, four posts, and then the one that goes out. */
export function Studio({ event: known, badge, badgeId = null, origin }: {
  /** An event on PRAMAAN, or null when the person tells us about another one. */
  event: PublicEvent | null;
  /** Only for an approved badge. It has no card id or details on purpose. */
  badge: BadgeHolder | null;
  /** Only keeps the work of two badges apart in this tab. It is never drawn or sent. */
  badgeId?: string | null;
  origin: string;
}) {
  const visit = `${known?.id ?? "own"}${badge ? `:badge:${badgeId ?? ""}` : ""}`;
  const [step, setStep] = useState<Saved["step"]>("talk");
  const [language, setLanguage] = useState<LanguageCode>(badge?.languageCode ?? "hi-IN");
  const [said, setSaid] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [names, setNames] = useState<SpokenName[]>([]);
  const [name, setName] = useState(badge?.fullNameEn ?? "");
  const [nameNative, setNameNative] = useState(badge?.fullNameNative ?? "");
  const [eventName, setEventName] = useState(known?.name ?? "");
  const [voice, setVoice] = useState<Voice>("english");
  const [angle, setAngle] = useState<Angle>("story");
  const [platform, setPlatform] = useState<Platform>("linkedin");
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const leaving = useRef(new AbortController());
  const player = usePlayer();
  /** Someone whose badge is still waiting needs no second one. */
  const remembered = useMe();
  /** Fetching the question's sound. */
  const asking = useRef<AbortController | null>(null);
  const quiet = () => {
    asking.current?.abort();
    player.stop();
  };

  useEffect(() => {
    if (leaving.current.signal.aborted) leaving.current = new AbortController();
    const current = leaving;
    return () => { current.current.abort(); asking.current?.abort(); };
  }, []);

  useEffect(() => {
    const saved = savedVisit(visit);
    if (saved && saved.step !== "talk") {
      setLanguage(saved.language); setSaid(saved.said); setQuestion(saved.question); setNames(saved.names ?? []);
      setVoice(saved.voice); setAngle(saved.angle); setPlatform(saved.platform); setDrafts(saved.drafts);
      if (!badge) { setName(saved.name); setNameNative(saved.nameNative); }
      if (!known) setEventName(saved.eventName);
      const finished = saved.drafts[draftKey(saved.voice, saved.angle)];
      setStep(saved.step === "finish" && !finished ? "choose" : saved.step);
    } else if (!badge) {
      // Starts in the language of their badge, or in the phone's own when it is one of ours.
      const own = navigator.languages.map((tag) => tag.slice(0, 2)).map((tag) => (tag === "or" ? "od-IN" : `${tag}-IN`));
      const match = own.map((code) => SUPPORTED_LANGUAGES.find((one) => one.code === code)).find(Boolean);
      const badgeLanguage = me.read()?.languageCode;
      const start = badgeLanguage ?? match?.code;
      if (start) setLanguage(start);
    }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);

  useEffect(() => {
    if (!restored || step === "talk") return;
    const timer = setTimeout(() => saveVisit(visit, { step, language, said, question, names, name, nameNative, eventName, voice, angle, platform, drafts }), 400);
    return () => clearTimeout(timer);
  }, [restored, visit, step, language, said, question, names, name, nameNative, eventName, voice, angle, platform, drafts]);

  const go = (next: Saved["step"]) => {
    setProblem(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  const event = useMemo(() => known ?? ownEvent(eventName), [known, eventName]);
  const holder = useMemo<BadgeHolder>(() => badge ?? { languageCode: language, fullNameEn: name, fullNameNative: nameNative || name, fields: {} }, [badge, language, name, nameNative]);
  const site = `${origin.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/post`;
  const factsFor = useCallback(({ text }: Made): PictureFacts => ({ event, holder, headline: text.headline, detail: text.detail, site }), [event, holder, site]);
  const link = known ? eventLink(known.id, origin) : `${origin.replace(/\/+$/, "")}/post`;

  /** Writes the four posts at the same time. Each one shows as soon as it is ready. */
  /** Every spelling the person checked: their own name if they said it, and the names in their story. */
  const spelledNames = (own: { english: string; native: string }, story: string) => [...ownSpelling(story, own.english, own.native), ...spellings(story, names)];
  const writeAll = (inVoice: Voice, answers: string[], about: string, again: readonly Angle[] = ANGLES, own = { english: name, native: nameNative }) => {
    const { signal } = leaving.current;
    const spelled = spelledNames(own, answers[0] ?? "");
    for (const one of again) {
      const key = draftKey(inVoice, one);
      setDrafts((old) => ({ ...old, [key]: { state: "writing" } }));
      write({ languageCode: language, event: about, said: answers, names: spelled }, one, inVoice, signal)
        .then((text) => firstDraft(text, one, false), () => firstDraft(readyPost(one, about, answers), one, true))
        .then((draft) => { if (!signal.aborted) setDrafts((old) => ({ ...old, [key]: draft })); });
    }
  };

  // A reload stops the posts that were being written, so those start again.
  useEffect(() => {
    if (!restored || (step !== "choose" && step !== "finish")) return;
    const missing = ANGLES.filter((one) => !drafts[draftKey(voice, one)]);
    if (missing.length > 0) writeAll(voice, said, event.name.trim(), missing);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the saved visit is back
  }, [restored]);

  const first = async (given: File | string) => {
    const { signal } = leaving.current;
    setBusy(true);
    setProblem(null);
    try {
      const heard = await hearFirst(given, language, signal);
      setSaid([heard.said]);
      setQuestion(heard.question);
      // What was typed in English letters is already spelled the way they want it.
      setNames(typeof given === "string" ? heard.names.filter((one) => one.heard !== one.english) : heard.names);
      // Their badge has the name they checked. What was just heard is only a guess.
      const mine = me.read();
      if (!badge && mine) { setName(mine.fullNameEn); setNameNative(mine.fullNameNative); }
      else if (!badge && heard.name) { setName(heard.name); setNameNative(heard.nameNative); }
      if (!known && heard.event) setEventName(heard.event);
      go("question");
      if (heard.questionToken) {
        const sound = new AbortController();
        asking.current = sound;
        getReadBack(heard.questionToken, sound.signal).then(({ audioBase64 }) => { if (audioBase64 && !sound.signal.aborted) player.play(audioBase64); }, () => undefined);
      }
    } catch (error) {
      if (signal.aborted) return;
      const found = toProblem(error);
      // What was typed is enough to go on, even when Sarvam is not there.
      if (typeof given === "string" && found.canRetry) { setSaid([given]); setQuestion(""); setNames([]); go("question"); }
      else setProblem(found.message);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };

  const second = async (given: File | string | null) => {
    const { signal } = leaving.current;
    quiet();
    setBusy(true);
    setProblem(null);
    try {
      let answers = said.slice(0, 1);
      if (given) answers = [...answers, typeof given === "string" ? given : await hear(given, language, signal)];
      let own = { english: name, native: nameNative };
      // A name heard in their own script is already right. One they typed here has no other script yet.
      if (!badge && name.trim() && (!nameNative || nameNative === name)) {
        own = await writeName(name.trim(), language, signal).catch(() => ({ english: name.trim(), native: name.trim() }));
        setName(own.english); setNameNative(own.native);
      }
      if (signal.aborted) return;
      setSaid(answers);
      setDrafts({});
      setVoice("english");
      go("choose");
      writeAll("english", answers, event.name.trim(), ANGLES, own);
    } catch (error) {
      if (!signal.aborted) setProblem(toProblem(error).message);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };

  const pickVoice = (next: Voice) => {
    setVoice(next);
    const missing = ANGLES.filter((one) => !drafts[draftKey(next, one)]);
    if (missing.length > 0) writeAll(next, said, event.name.trim(), missing);
  };

  const restart = () => {
    leaving.current.abort();
    leaving.current = new AbortController();
    quiet();
    forgetVisit(visit);
    setSaid([]); setQuestion(""); setNames([]); setDrafts({}); setVoice("english"); setPlatform("linkedin"); setBusy(false);
    if (!badge) { setName(""); setNameNative(""); }
    if (!known) setEventName("");
    go("talk");
  };

  const key = draftKey(voice, angle);
  const draft = drafts[key];
  const about = { languageCode: language, event: event.name.trim(), said, names: spelledNames({ english: name, native: nameNative }, said[0] ?? "") };
  return (
    <div className={`min-h-svh font-brand transition-colors duration-500 motion-reduce:transition-none ${COLOUR[step]}`}>
      <SiteHeader menu={step === "talk" || step === "finish"} />
      {step !== "talk" && (
        <p className="mx-auto w-full max-w-[84rem] px-5 pt-5 text-right sm:px-10">
          <button type="button" onClick={restart} className="rounded-sm text-lg font-semibold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-current">New post</button>
        </p>
      )}
      <main className="mx-auto w-full max-w-[84rem] px-5 pb-16 pt-8 sm:px-10">
        {step === "talk" && (
          <TalkStep eventName={known?.name ?? null} language={language} onLanguage={badge ? null : setLanguage} site={site} busy={busy} problem={problem} onProblem={setProblem} onTap={player.unlock} onAnswer={(given) => void first(given)} />
        )}
        {step === "question" && (
          <QuestionStep
            said={said[0] ?? ""} question={question} language={language} busy={busy} problem={problem} speaking={player.playing} names={names}
            onFixName={(heard, typed) => { const next = fixName(said[0] ?? "", names, heard, typed); setSaid([[...next.story].slice(0, ANSWER_LIMIT).join("")]); setNames(next.names); }}
            name={badge ? null : name} eventName={known ? null : eventName} onSaid={(text) => setSaid([text])} onName={(text) => { setName(text); setNameNative(""); }} onEventName={setEventName}
            onProblem={setProblem} onTap={quiet} onAnswer={(given) => void second(given)}
          />
        )}
        {step === "choose" && (
          <ChooseStep drafts={drafts} voice={voice} language={language} factsFor={factsFor} onVoice={pickVoice} onRetry={(one) => writeAll(voice, said, event.name.trim(), [one])} onPick={(one) => { setAngle(one); go("finish"); }} />
        )}
        {step === "finish" && draft?.state === "done" && (
          <FinishStep
            key={key} made={draft.history.now} canUndo={draft.history.past.length > 0} facts={factsFor(draft.history.now)} angle={angle} voice={voice} about={about}
            platform={platform} onPlatform={setPlatform} link={link} hasBadge={Boolean(badge)}
            onMade={(change, group) => setDrafts((old) => {
              const now = old[key];
              return now?.state === "done" ? { ...old, [key]: { ...now, history: addStep(now.history, change(now.history.now), group) } } : old;
            })}
            onUndo={() => setDrafts((old) => {
              const now = old[key];
              return now?.state === "done" ? { ...old, [key]: { ...now, history: undo(now.history) } } : old;
            })}
            onBack={() => go("choose")}
          />
        )}
        {step === "finish" && (
          <div className="mt-14 max-w-3xl">
            {badge || remembered ? (
              <button type="button" onClick={restart} className={SECONDARY}>Make another post</button>
            ) : (
              <NextStep title="Get a badge too" text="Say your name in your own language. It gets written in English and in your script." go={{ href: known ? `/participate/${known.id}` : FIRST_BADGE, label: "Get your badge" }} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
