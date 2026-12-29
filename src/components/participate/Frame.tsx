import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";

/** The page around a participant. */
export function Frame({ children, strip }: { children: ReactNode; strip?: boolean }) {
  return <AppShell width="max-w-4xl" strip={strip}>{children}</AppShell>;
}
