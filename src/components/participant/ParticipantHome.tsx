"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { forgetLastBadge } from "@/components/participate/forget";
import { AuthForm } from "@/components/app/AuthForm";
import { PRIMARY, PageTitle } from "@/components/organiser/ui";
import { toProblem } from "@/components/participate/participate-api";
import { LINK, Notice } from "@/components/participate/ui";
import { canSave, saveFromPhone } from "./claims";
import { MY_BADGES } from "./links";
import { MyBadges } from "./MyBadges";
import { listBadges, register, signIn, signOut, signedOut, whoAmI, type MyBadge, type Participant } from "./participant-api";

/** How often to look for an approval while a badge is waiting. */
const POLL_MS = 10_000;

type View =
  | { at: "loading" }
  | { at: "failed"; message: string }
  | { at: "form"; ended: boolean; saving: boolean }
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

  const showForm = useCallback((ended: boolean) => {
    setSaved(false);
    setView({ at: "form", ended, saving: coming.current !== null && canSave(coming.current) });
  }, []);

  const open = useCallback(async (who: Participant, save: boolean) => {
    const signal = begin();
    const cardId = coming.current;
    setNotice(null);
    setView({ at: "loading" });
    try {
      if (save && cardId && canSave(cardId)) {
        try {
          // Another tab may have changed the account, and a saved badge can't be moved.
          const now = await whoAmI(signal);
          if (signal.aborted) return;
          if (!now) return showForm(true);
          if (now.id !== who.id) return setView({ at: "ask", who: now });
          await saveFromPhone(cardId, signal);
          if (!signal.aborted) setSaved(true);
        } catch (error) {
          if (signal.aborted) return;
          if (signedOut(error)) return showForm(true);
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
      if (signedOut(error)) return showForm(true);
      setView({ at: "failed", message: toProblem(error).message });
    }
  }, [showForm]);

  const start = useCallback(async () => {
    const signal = begin();
    setView({ at: "loading" });
    try {
      const who = await whoAmI(signal);
      if (signal.aborted) return;
      if (!who) return showForm(false);
      if (coming.current && canSave(coming.current)) return setView({ at: "ask", who });
      void open(who, false);
    } catch (error) {
      if (!signal.aborted) setView({ at: "failed", message: toProblem(error).message });
    }
  }, [open, showForm]);

  useEffect(() => {
    void start();
    return () => request.current?.abort();
  }, [start]);

  // An approval may come in, or another tab may change the account. Rests while the page is hidden.
  const who = view.at === "badges" ? view.who : null;
  const waiting = view.at === "badges" && view.badges.some(({ status }) => status === "pending" || status === "flagged");
  useEffect(() => {
    // Asking again now would cancel the sign-out.
    if (!who || leaving) return;
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      if (waiting && !over) timer = setTimeout(refresh, POLL_MS);
    };
    const refresh = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const signal = begin();
      try {
        const now = await whoAmI(signal);
        const badges = now && await listBadges(signal);
        if (signal.aborted) return;
        if (now?.id !== who.id) {
          // The badge they came with belongs to whoever was here before.
          coming.current = null;
          setNotice(null);
          setSaved(false);
        }
        if (!now || !badges) return showForm(true);
        setView({ at: "badges", who: now.id === who.id ? who : now, badges });
      } catch (error) {
        if (signal.aborted) return;
        if (signedOut(error)) {
          coming.current = null;
          setNotice(null);
          return showForm(true);
        }
        // Anything else keeps the badges that are already here.
      }
      later();
    };
    later();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [who, waiting, leaving, showForm]);

  const leave = async () => {
    const signal = begin();
    setLeaving(true);
    setNotice(null);
    try {
      await signOut(signal);
      // The next person on this phone should not be greeted by their name, or find the badge at the event's link.
      forgetLastBadge();
      // From the list, the next person to sign in may be someone else. From the question, they chose to switch.
      if (view.at === "badges") coming.current = null;
      showForm(false);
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
          intro={view.saving ? "Sign in to save your badge, then open it on any phone." : "Find your badges on any phone, download them and make a post."}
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
