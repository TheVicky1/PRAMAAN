import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";

/** The page around a participant. */
export function Frame({ children, strip, back }: { children: ReactNode; strip?: boolean; back?: boolean }) {
  return <AppShell strip={strip} back={back}>{children}</AppShell>;
}
