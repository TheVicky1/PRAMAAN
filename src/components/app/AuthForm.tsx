"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FOCUS, PRIMARY, PageTitle, Problem, TextField } from "@/components/organiser/ui";

export interface AuthInput {
  name: string;
  email: string;
  password: string;
}

/** Sign in and register, for organisers and participants. Each has its own accounts. */
export function AuthForm({ intro, name, art, waiting = false, onSubmit, children }: {
  intro: string;
  name: { label: string; hint?: string; autoComplete: string };
  art: { src: string };
  /** The next page is on its way. */
  waiting?: boolean;
  /** Throws an error whose message can be shown. */
  onSubmit: (input: AuthInput, isNew: boolean) => Promise<void>;
  /** Goes under the form. */
  children?: ReactNode;
}) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || waiting;
  /** A second tap can come before the page is drawn again, when `busy` is still false. */
  const locked = useRef(false);
  // Until React is running, the browser would submit the form itself.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || locked.current) return;
    locked.current = true;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      await onSubmit({ name: String(form.get("name") ?? ""), email: String(form.get("email")), password: String(form.get("password")) }, isNew);
    } catch (cause) {
      setError(cause as Error);
    } finally {
      setSending(false);
      locked.current = false;
    }
  }

  return (
    <div className="hand-drawn fill grid overflow-hidden bg-white lg:grid-cols-[5fr_7fr]">
      <div className="mx-auto flex w-full max-w-xl flex-col justify-center p-6 sm:p-10">
        <PageTitle>{isNew ? "Create your account" : "Sign in"}</PageTitle>
        <p className="mt-2 text-xl leading-snug text-ink-soft">{intro}</p>
        <form method="post" onSubmit={submit} className="mt-7 space-y-5">
          {isNew && <TextField id="name" name="name" {...name} required minLength={2} maxLength={120} />}
          <TextField id="email" name="email" type="email" label="Email" autoComplete="email" required maxLength={200} />
          <TextField
            // A new field per mode, so the browser offers the right kind of password.
            key={isNew ? "new" : "current"}
            id="password"
            name="password"
            type="password"
            label="Password"
            hint={isNew ? "At least 8 characters." : undefined}
            autoComplete={isNew ? "new-password" : "current-password"}
            required
            minLength={isNew ? 8 : undefined}
            maxLength={128}
          />
          <Problem error={error} />
          <button type="submit" disabled={busy || !ready} className={`${PRIMARY} w-full`}>
            {isNew ? (busy ? "Creating account…" : "Create account") : busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-lg">
          {isNew ? "Already have an account?" : "First time here?"}{" "}
          <button type="button" onClick={() => { setIsNew(!isNew); setError(null); }} className={`rounded-sm font-semibold underline underline-offset-4 ${FOCUS}`}>
            {isNew ? "Sign in" : "Create an account"}
          </button>
        </p>
        {children}
      </div>
      <div className="relative border-l-[2.5px] border-ink max-lg:hidden">
        <Image src={art.src} alt="" fill sizes="(min-width: 1024px) 58vw, 1px" quality={90} priority className="object-cover" />
      </div>
    </div>
  );
}
