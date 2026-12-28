"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthForm } from "@/components/app/AuthForm";
import { PRIMARY, PageTitle } from "@/components/organiser/ui";
import { toProblem } from "@/components/participate/participate-api";
import { LINK, Notice } from "@/components/participate/ui";
import { canSave, saveFromPhone } from "./claims";
import { MY_BADGES } from "./links";
import { MyBadges } from "./MyBadges";
import { listBadges, register, signIn, signOut, signedOut, whoAmI, type MyBadge, type Participant } from "./participant-api";

type View =
  | { at: "loading" }
  | { at: "failed"; message: string }
  | { at: "form"; ended: boolean }
  /** Someone was signed in already. On a shared phone that may not be the badge's owner. */
  | { at: "ask"; who: Participant }
  | { at: "badges"; who: Participant; badges: MyBadge[] };

export function ParticipantHome({ origin, badge }: {
  origin: string;
  /** The badge the person came to save. */
  badge: string | null;
}) {
  const [view, setView] = useState<View>({ at: "loading" });
  const [notice, setNotice] = useState<{ message: string; retry?: () => void } | null>(null);
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Null once it is dealt with, so coming back to this tab doesn't repeat it. */
  const coming = useRef(badge);
  const request = useRef<AbortController | null>(null);

  // The form or question that had the focus is gone, so keyboard and screen reader users start at the new page.
  const page = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (view.at === "loading" || view.at === "failed") return;
    if (moved.current) page.current?.focus({ preventScroll: true });
    moved.current = true;
  }, [view.at]);

  /** Only the newest request may change the page. */
  const begin = () => {
    request.current?.abort();
    request.current = new AbortController();
    return request.current.signal;
  };

  const open = useCallback(async (who: Participant, save: boolean) => {
    const signal = begin();
    const cardId = coming.current;
    setNotice(null);
    setView({ at: "loading" });
    try {
      if (save && cardId && canSave(cardId)) {
        try {
          await saveFromPhone(cardId, signal);
          if (!signal.aborted) setSaved(true);
        } catch (error) {
          if (signal.aborted) return;
          if (signedOut(error)) return setView({ at: "form", ended: true });
          const problem = toProblem(error);
          setNotice({ message: problem.message, retry: problem.canRetry ? () => void open(who, true) : undefined });
        }
      }
      const badges = await listBadges(signal);
      if (signal.aborted) return;
      // Kept when saving failed, so "Try again" still knows which badge.
      if (!cardId || !canSave(cardId)) coming.current = null;
      window.history.replaceState(null, "", MY_BADGES);
      setView({ at: "badges", who, badges });
    } catch (error) {
      if (signal.aborted) return;
      setView(signedOut(error) ? { at: "form", ended: true } : { at: "failed", message: toProblem(error).message });
    }
  }, []);

  const start = useCallback(async () => {
    const signal = begin();
    setView({ at: "loading" });
    try {
      const who = await whoAmI(signal);
      if (signal.aborted) return;
      if (!who) return setView({ at: "form", ended: false });
      if (coming.current && canSave(coming.current)) return setView({ at: "ask", who });
      void open(who, false);
    } catch (error) {
      if (!signal.aborted) setView({ at: "failed", message: toProblem(error).message });
    }
  }, [open]);

  useEffect(() => {
    void start();
    return () => request.current?.abort();
  }, [start]);

  // An approval may have come in while this page was in the background.
  const who = view.at === "badges" ? view.who : null;
  useEffect(() => {
    if (!who) return;
    const refresh = async () => {
      if (document.hidden) return;
      const signal = begin();
      try {
        const badges = await listBadges(signal);
        if (!signal.aborted) setView({ at: "badges", who, badges });
      } catch (error) {
        // Anything else keeps the badges that are already here.
        if (!signal.aborted && signedOut(error)) setView({ at: "form", ended: true });
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [who]);

  const leave = async () => {
    const signal = begin();
    setLeaving(true);
    setNotice(null);
    try {
      await signOut(signal);
      setSaved(false);
      setView({ at: "form", ended: false });
    } catch (error) {
      if (!signal.aborted) setNotice({ message: toProblem(error).message });
    }
    setLeaving(false);
  };

  const told = notice && <div className="mb-6"><Notice action={notice.retry && { label: "Try again", onClick: notice.retry }}>{notice.message}</Notice></div>;

  if (view.at === "loading") return <p role="status" className="text-xl">Opening your badges</p>;
  if (view.at === "failed") return <Notice action={{ label: "Try again", onClick: () => void start() }}>{view.message}</Notice>;
  if (view.at === "ask") {
    return (
      <div ref={page} tabIndex={-1} className="max-w-2xl outline-none">
        {told}
        <PageTitle>Save it to {view.who.name}&rsquo;s account?</PageTitle>
        <p className="mb-7 mt-3 text-xl leading-snug wrap-anywhere">
          This phone is signed in as {view.who.email}. A saved badge can&rsquo;t be moved to another account later.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" disabled={leaving} onClick={() => void open(view.who, true)} className={PRIMARY}>Save to this account</button>
          <button type="button" disabled={leaving} onClick={leave} className={LINK}>Use another account</button>
        </div>
      </div>
    );
  }
  if (view.at === "form") {
    return (
      <div ref={page} tabIndex={-1} className="outline-none">
        {view.ended && <div className="mb-6"><Notice>You were signed out. Sign in again.</Notice></div>}
        <AuthForm
          intro={badge && canSave(badge) ? "Sign in to save your badge, then open it on any phone." : "Find your badges on any phone, download them and make a post."}
          name={{ label: "Your name", autoComplete: "name" }}
          art={{ src: "/art/campus-microphone.webp", width: 1400, height: 875 }}
          onSubmit={async ({ name, email, password }, isNew) => {
            const signal = begin();
            const someone = await (isNew ? register({ name, email, password }, signal) : signIn({ email, password }, signal));
            void open(someone, true);
          }}
        >
          <p className="mt-3 text-lg">
            Making a badge needs no account. <Link href="/participate/demo" className={LINK}>Make a sample badge</Link>
          </p>
        </AuthForm>
      </div>
    );
  }
  return (
    <div ref={page} tabIndex={-1} className="outline-none">
      {told}
      {saved && <p role="status" className="mb-6 rounded-lg border-2 border-peacock bg-white px-4 py-3 text-lg leading-snug wrap-anywhere">Badge saved to {view.who.name}&rsquo;s account.</p>}
      <MyBadges name={view.who.name} badges={view.badges} origin={origin} leaving={leaving} onSignOut={leave} />
    </div>
  );
}
