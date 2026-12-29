"use client";

import { useEffect, useRef } from "react";

/**
 * Makes the browser's and the phone's own back button go one step back in a
 * task, instead of leaving the page. `depth` is how many steps can be undone.
 * Steps that were already behind when the page opened don't count.
 */
export function useBackSteps(depth: number, onBack: () => void, ready = true) {
  const start = useRef<number | null>(null);
  /** Entries this page has added to the history. */
  const added = useRef(0);
  /** The browser also reports the entries that are taken out here. */
  const own = useRef(false);
  const back = useRef(onBack);
  useEffect(() => { back.current = onBack; });

  useEffect(() => {
    if (!ready) return;
    if (start.current === null) {
      start.current = depth;
      // Left over from before a reload, or from an earlier visit. They are taken out just below.
      added.current = window.history.state?.step ?? 0;
    }
    const wanted = Math.max(0, depth - start.current);
    while (added.current < wanted) {
      added.current++;
      window.history.pushState({ ...window.history.state, step: added.current }, "");
    }
    if (added.current > wanted) {
      own.current = true;
      window.history.go(wanted - added.current);
      added.current = wanted;
    }
  }, [depth, ready]);

  useEffect(() => {
    const popped = (event: PopStateEvent) => {
      if (own.current) {
        own.current = false;
        return;
      }
      const to: number = event.state?.step ?? 0;
      if (to < added.current) {
        added.current = to;
        back.current();
      } else if (to > added.current) {
        // The browser's forward button: a step is only done by doing it.
        own.current = true;
        window.history.go(added.current - to);
      }
    };
    window.addEventListener("popstate", popped);
    return () => window.removeEventListener("popstate", popped);
  }, []);
}
