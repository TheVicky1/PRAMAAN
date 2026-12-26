"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { register, signIn, toApiError, type OrganiserApiError } from "./organiser-api";
import { FOCUS, PRIMARY, PageTitle, Problem, TextField } from "./ui";

export function AuthPanel() {
  const router = useRouter();
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<OrganiserApiError | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;
  // Until React is running, the browser would submit the form itself.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setSending(true);
    setError(null);
    try {
      if (isNew) await register({ name: String(form.get("name")), email, password });
      else await signIn({ email, password });
      // The page is rendered on the server, which can now read the session.
      startRefresh(() => router.refresh());
    } catch (cause) {
      setError(toApiError(cause));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="hand-drawn grid overflow-hidden bg-white lg:grid-cols-[5fr_6fr]">
      <div className="p-6 sm:p-10">
        <PageTitle>{isNew ? "Create your account" : "Sign in"}</PageTitle>
        <p className="mt-2 text-xl leading-snug text-ink-soft">
          Create events and approve badges. People making a badge never need an account.
        </p>
        <form method="post" onSubmit={submit} className="mt-7 space-y-5">
          {isNew && (
            <TextField id="name" name="name" label="Your name or organisation" hint="Shown on every badge as the issuer." autoComplete="organization" required minLength={2} maxLength={120} />
          )}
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
          <button type="submit" disabled={busy || !ready} className={PRIMARY}>
            {isNew ? (busy ? "Creating account…" : "Create account") : busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-lg">
          {isNew ? "Already have an account?" : "First time here?"}{" "}
          <button type="button" onClick={() => { setIsNew(!isNew); setError(null); }} className={`rounded-sm font-semibold underline underline-offset-4 ${FOCUS}`}>
            {isNew ? "Sign in" : "Create an account"}
          </button>
        </p>
      </div>
      <Image
        src="/art/campus-counter.webp"
        alt=""
        width={1600}
        height={864}
        sizes="(min-width: 1152px) 600px, (min-width: 1024px) 52vw, 1px"
        quality={90}
        priority
        className="h-full w-full border-l-[2.5px] border-ink object-cover max-lg:hidden"
      />
    </div>
  );
}
