"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { AuthForm } from "@/components/app/AuthForm";
import { register, signIn, toApiError } from "./organiser-api";

export function AuthPanel() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  return (
    <AuthForm
      intro="Create events and approve badges. People making a badge never need an account."
      name={{ label: "Your name or organisation", hint: "Shown on every badge as the issuer.", autoComplete: "organization" }}
      art={{ src: "/art/campus-counter.webp", width: 1600, height: 864 }}
      waiting={refreshing}
      onSubmit={async ({ name, email, password }, isNew) => {
        try {
          if (isNew) await register({ name, email, password });
          else await signIn({ email, password });
        } catch (cause) {
          throw toApiError(cause);
        }
        // The page is rendered on the server, which can now read the session.
        startRefresh(() => router.refresh());
      }}
    />
  );
}
