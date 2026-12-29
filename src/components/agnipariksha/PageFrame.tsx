import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";

/** For private links. No menu, and never the name of whoever used this phone before. */
export function PageFrame({ children }: { children: ReactNode }) {
  return <AppShell width="max-w-xl" menu={false}>{children}</AppShell>;
}

export function BadLink() {
  return (
    <PageFrame>
      <h1 className="text-2xl font-bold">This link does not work</h1>
      <p className="mt-3 text-lg">
        Open the full link you were given after you sent your names. If it still does not work, ask
        the person who invited you.
      </p>
    </PageFrame>
  );
}
