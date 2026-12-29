"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { knownLanguage, pickedLanguage } from "@/components/app/language";
import { backFrom } from "@/components/app/back";
import { BackBar } from "@/components/app/BackBar";
import { me, useMe } from "@/components/app/me";
import { NextStep } from "@/components/app/NextStep";
import { PAGE } from "@/components/app/page-width";
import { SiteHeader } from "@/components/app/SiteHeader";
import { StepBar } from "@/components/app/StepBar";
import { useBackSteps } from "@/components/app/use-back-steps";
import { FIRST_BADGE } from "@/components/app/platform-links";
import { SECONDARY } from "@/components/organiser/ui";
import type { BadgeHolder } from "@/components/organiser/BadgePreview";
import { savedCaptions } from "@/components/participate/flow";
import { getReadBack, toProblem } from "@/components/participate/participate-api";
import { postEditor } from "@/components/participant/links";
import { LINK } from "@/components/participate/ui";
import { usePlayer } from "@/components/participate/use-player";
import { eventLink } from "@/lib/events/links";
import type { PublicEvent } from "@/lib/events/public-event";
import { fixName, ownSpelling, spellings, type SpokenName } from "@/lib/post/names";
import { ANGLES, ANSWER_LIMIT, goingPost, goingWords, readyPost, type Angle, type Platform, type PostKind, type Voice } from "@/lib/post/posts";
import type { LanguageCode } from "@/types/pramaan";
import { hear, hearFirst, write, writeName } from "./api";
import { ChooseStep } from "./ChooseStep";
import { step as addStep, switchTemplate, undo, type PictureFacts } from "./design";
import { FinishStep } from "./FinishStep";
import { draftKey, firstDraft, forStorage, ownEvent, withoutBadge, type Drafts, type Made, type Saved } from "./made";
import { NewPost } from "./NewPost";
import { QuestionStep } from "./QuestionStep";
import { TalkStep } from "./TalkStep";
import { forgetVisit, onForgotten, readVisit, writeVisit, type Visit } from "./visit-store";
import { WhenStep } from "./WhenStep";

const COLOUR = { talk: "bg-signal text-ink", question: "bg-rani text-ink", choose: "bg-night text-white", finish: "bg-paper text-ink" } as const;

const STEPS = [
  { id: "talk", name: "Talk" },
  { id: "question", name: "Question" },
  { id: "choose", name: "Choose" },
  { id: "finish", name: "Finish" },
] as const;

const LINK_HERE = "rounded-sm text-lg font-semibold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-current";

/** The whole visit: talk, one question, four posts, and then the one that goes out. */
export function Studio({ event: known, badge, badgeId = null, say = null, put = false, origin }: {
  /** An event on PRAMAAN, or null when the person tells us about another one. */
  event: PublicEvent | null;
  /** Only for an approved badge. It has no card id or details on purpose. */
  badge: BadgeHolder | null;
  /** Only keeps the work of two badges apart in this tab. It is never drawn or sent. */
  badgeId?: string | null;
  /** Set by a link that already says whether they have been to the event. */
  say?: "going" | "been" | null;
  /** They came to put their new badge on the post they made while waiting. */
  put?: boolean;
  origin: string;
}) {
  const [when, setWhen] = useState<"ask" | "been">(known && say !== "been" ? "ask" : "been");
  const [step, setStep] = useState<Saved["step"]>("talk");
  const [language, setLanguage] = useState<LanguageCode>(badge?.languageCode ?? "hi-IN");
  const [said, setSaid] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [names, setNames] = useState<SpokenName[]>([]);
  const [name, setName] = useState(badge?.fullNameEn ?? "");
  const [nameNative, setNameNative] = useState(badge?.fullNameNative ?? "");
  const [eventName, setEventName] = useState(known?.name ?? "");
  const [voice, setVoice] = useState<Voice>("english");
  const [angle, setAngle] = useState<PostKind>("story");
  const [platform, setPlatform] = useState<Platform>("linkedin");
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  /** This page is being replaced, so its history is left alone. */
  const [gone, setGone] = useState(false);
  const [showPost, setShowPost] = useState(false);
  const leaving = useRef(new AbortController());
  /** Stops posts that are still being written, when they are written again. */
  const writing = useRef(new AbortController());
  const player = usePlayer();
  /** Saves what has changed in the last moment, if anything has. */
  const unsaved = useRef<(() => void) | null>(null);
  /** Someone whose badge is still waiting needs no second one. */
  const remembered = useMe();
  /** Fetching the question's sound. */
  const asking = useRef<AbortController | null>(null);
  /** Whose post this is. Only known once the phone can be read. */
  const visit = useRef<Visit>({ cardId: badgeId, eventId: known?.id ?? null });
  const quiet = () => {
    asking.current?.abort();
    player.stop();
  };

  useEffect(() => {
    if (leaving.current.signal.aborted) leaving.current = new AbortController();
    if (writing.current.signal.aborted) writing.current = new AbortController();
    const [current, posts] = [leaving, writing];
    return () => { current.current.abort(); posts.current.abort(); asking.current?.abort(); };
  }, []);

  useEffect(() => {
    visit.current = { ...visit.current, cardId: badgeId ?? me.read()?.cardId ?? null };
    if (badgeId) me.seen(badgeId);
    const saved = readVisit(visit.current);
    if (saved && saved.step !== "talk") {
      setLanguage(saved.language); setSaid(saved.said); setQuestion(saved.question); setNames(saved.names ?? []);
      setVoice(saved.voice); setAngle(saved.angle); setPlatform(saved.platform);
      if (!badge) { setName(saved.name); setNameNative(saved.nameNative); }
      if (!known) setEventName(saved.eventName);
      const key = draftKey(saved.voice, saved.angle);
      const drafts = badge ? saved.drafts : withoutBadge(saved.drafts);
      const finished = drafts[key];
      // Undo takes the badge off again.
      const history = put && badge && finished?.state === "done" && addStep(finished.history, { ...finished.history.now, design: switchTemplate(finished.history.now.design, "badge") });
      setDrafts(history ? { ...drafts, [key]: { ...finished, history } } : drafts);
      if (history) setShowPost(true);
      // Without this, a reload would put it back after an undo.
      if (put) window.history.replaceState(null, "", `/post?badge=${badgeId}`);
      setStep(saved.step === "finish" && !finished ? "choose" : saved.step);
    } else if (!badge) {
      // Starts in the language of their badge, or in the phone's own when it is one of ours.
      const start = knownLanguage();
      if (start) setLanguage(start);
      const mine = me.read();
      if (mine) { setName(mine.fullNameEn); setNameNative(mine.fullNameNative); }
    }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);

  useEffect(() => {
    if (!restored || step === "talk") return;
    const save = () => {
      unsaved.current = null;
      writeVisit(visit.current, forStorage({ step, language, said, question, names, name, nameNative, eventName, voice, angle, platform, drafts }));
    };
    unsaved.current = save;
    const timer = setTimeout(save, 400);
    return () => clearTimeout(timer);
  }, [restored, step, language, said, question, names, name, nameNative, eventName, voice, angle, platform, drafts]);

  // They tapped to see their badge on the post, so the post comes into view and not the settings above it.
  useEffect(() => {
    if (!showPost) return;
    const timer = setTimeout(() => document.getElementById("post-view")?.scrollIntoView({ block: "start" }), 250);
    return () => clearTimeout(timer);
  }, [showPost]);

  // Leaving straight after a change must not lose it.
  useEffect(() => () => unsaved.current?.(), []);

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
    const { signal } = writing.current;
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
    if (!restored || angle === "going" || (step !== "choose" && step !== "finish")) return;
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
      // A post from the last answer must not arrive between the new ones.
      writing.current.abort();
      writing.current = new AbortController();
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
    if (angle === "going" && step === "finish") return;
    const missing = ANGLES.filter((one) => !drafts[draftKey(next, one)]);
    if (missing.length > 0) writeAll(next, said, event.name.trim(), missing);
  };

  const restart = () => {
    leaving.current.abort();
    leaving.current = new AbortController();
    writing.current.abort();
    writing.current = new AbortController();
    quiet();
    unsaved.current = null;
    forgetVisit(visit.current);
    setSaid([]); setQuestion(""); setNames([]); setDrafts({}); setVoice("english"); setPlatform("linkedin"); setAngle("story"); setBusy(false);
    if (!badge) { setName(me.read()?.fullNameEn ?? ""); setNameNative(me.read()?.fullNameNative ?? ""); }
    if (!known) setEventName("");
    setWhen(known ? "ask" : "been");
    go("talk");
  };

  // "Not you?" while a post is open: the next person must not see it.
  const forgotten = useRef<(cardId: string | null) => void>(() => undefined);
  useEffect(() => {
    forgotten.current = (cardId) => {
      if (cardId !== null && cardId !== visit.current.cardId) return;
      restart();
      visit.current = { ...visit.current, cardId: null };
      if (badge) {
        setGone(true);
        window.location.replace("/post");
      }
    };
  });
  useEffect(() => onForgotten((cardId) => forgotten.current(cardId)), []);

  const pickLanguage = (next: LanguageCode) => {
    pickedLanguage.write(next);
    setLanguage(next);
  };

  /** Nothing to tell yet, so the post is ready in one tap. */
  const going = async () => {
    const { signal } = leaving.current;
    setBusy(true);
    let own = { english: name.trim(), native: nameNative };
    if (!badge && !nameNative) own = await writeName(own.english, language, signal).catch(() => ({ english: name.trim(), native: name.trim() }));
    if (signal.aborted) return;
    setBusy(false);
    if (!badge) { setName(own.english); setNameNative(own.native); }
    const about = event.name.trim();
    setSaid([goingWords(about)]); setQuestion(""); setNames([]); setAngle("going"); setVoice("english");
    setDrafts(Object.fromEntries((["english", "native"] as const).map((one) => {
      const draft = firstDraft(goingPost(about, language, one, badgeId ? savedCaptions.read(badgeId) : null), "going", false);
      if (draft.state === "done" && badge) draft.history.now.design = switchTemplate(draft.history.now.design, "badge");
      return [draftKey(one, "going"), draft];
    })));
    go("finish");
  };

  const key = draftKey(voice, angle);
  const draft = drafts[key];

  const asks = known !== null && say !== "been";
  /** Which of the steps this is. "I'm going" has none: it is ready at once. */
  const ownWay = step === "finish" && angle === "going";
  const at = STEPS.findIndex(({ id }) => id === step);
  const canGoBack = busy || step !== "talk" || (asks && when === "been");
  const stepBack = () => {
    quiet();
    setProblem(null);
    if (busy) {
      // What was being sent is stopped, and they stay where they are.
      leaving.current.abort();
      leaving.current = new AbortController();
      setBusy(false);
    } else if (step === "finish") {
      if (ownWay) setWhen(asks ? "ask" : "been");
      go(ownWay ? "talk" : "choose");
    } else if (step === "choose") go("question");
    else if (step === "question") go("talk");
    else if (asks) setWhen("ask");
  };
  const depth = (ownWay ? 1 : at + (asks && when === "been" ? 1 : 0)) + (busy ? 1 : 0);
  useBackSteps(depth, stepBack, restored && !gone);

  // Forward again, with everything they had.
  const goingDraft = drafts[draftKey("english", "going")]?.state === "done";
  const keepGoing = () => { setSaid([goingWords(event.name.trim())]); setQuestion(""); setNames([]); setAngle("going"); go("finish"); };
  const been = () => {
    if (angle === "going") { setSaid([]); setAngle("story"); }
    setWhen("been");
    go("talk");
  };
  const keepPosts = () => {
    const missing = ANGLES.filter((one) => !drafts[draftKey(voice, one)]);
    if (missing.length > 0) writeAll(voice, said, event.name.trim(), missing);
    go("choose");
  };
  const hasPosts = ANGLES.some((one) => drafts[draftKey(voice, one)]);
  const start = known ? { href: `/event/${known.id}`, label: known.name } : backFrom("/post");
  const back = !canGoBack ? start : { onBack: stepBack, label: busy ? "Cancel" : ownWay || step === "talk" ? "Start" : STEPS[at - 1]!.name };
  const about = { languageCode: language, event: event.name.trim(), said, names: spelledNames({ english: name, native: nameNative }, said[0] ?? "") };
  return (
    <div className={`app-screen group/screen flex min-h-svh flex-col font-brand transition-colors duration-500 motion-reduce:transition-none ${COLOUR[step]}`}>
      <SiteHeader menu={step === "talk" || step === "finish"} />
      <div className={`pt-2 sm:pt-3 ${PAGE}`}>
        {ownWay || (step === "talk" && when === "ask") ? <BackBar back={back} /> : <StepBar back={back} steps={STEPS.map(({ name: one }) => one)} at={at} />}
      </div>
      <main className={`flex grow flex-col pt-1 pb-6 max-md:group-has-data-tabs/screen:pb-24 md:pb-10 ${PAGE}`}>
        {step === "talk" && when === "ask" && known && (
          <WhenStep
            eventName={known.name} askName={!badge && !remembered} name={name} busy={busy || !restored} problem={problem}
            onName={(text) => { setName(text); setNameNative(""); }} onGoing={() => void going()} onBeen={been} onKeep={goingDraft && !busy ? keepGoing : null}
          />
        )}
        {step === "talk" && when === "been" && !known && remembered && (
          <p className="mb-3 text-xl">Is it about {remembered.eventName}? <Link href={remembered.status === "valid" ? postEditor(remembered.cardId) : `/post?event=${remembered.eventId}`} className={LINK}>Use your badge</Link></p>
        )}
        {step === "talk" && when === "been" && (
          <TalkStep before={said[0]} onKeep={said.length > 0 ? () => go("question") : null} eventName={known?.name ?? null} language={language} onLanguage={badge ? null : pickLanguage} site={site} busy={busy} problem={problem} onProblem={setProblem} onTap={player.unlock} onAnswer={(given) => void first(given)} />
        )}
        {step === "question" && (
          <QuestionStep
            before={said[1]} onKeep={hasPosts ? keepPosts : null}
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
            onVoice={angle === "going" ? setVoice : null}
          />
        )}
        {(step === "question" || step === "choose") && !busy && (
          <p className="mt-6"><NewPost onNew={restart} className={LINK_HERE} /></p>
        )}
        {step === "finish" && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-6">
            <NewPost onNew={restart} className={SECONDARY} />
            {!badge && !remembered && (
              <NextStep title="Get a badge too" text={name.trim() ? `We already have your name, ${name.trim()}. Check it, and your badge is on its way.` : "Say your name in your own language. It gets written in English and in your script."} go={{ href: known ? `/participate/${known.id}` : FIRST_BADGE, label: "Get your badge" }} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
