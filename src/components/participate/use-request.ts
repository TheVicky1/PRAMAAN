"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toProblem, type ParticipateError } from "./participate-api";

interface RequestState {
  busy: boolean;
  problem: ParticipateError | null;
  /** Sends the same thing again, so nobody has to repeat a recording. */
  retry: (() => void) | null;
}

const IDLE: RequestState = { busy: false, problem: null, retry: null };

/** Runs one request at a time. A reply that arrives after a newer one started is ignored. */
export function useRequest() {
  const current = useRef<AbortController | null>(null);
  const [state, setState] = useState(IDLE);

  const reset = useCallback(() => {
    current.current?.abort();
    setState(IDLE);
  }, []);

  const run = useCallback(<T,>(work: (signal: AbortSignal) => Promise<T>, done: (result: T) => void) => {
    const start = () => {
      current.current?.abort();
      const controller = new AbortController();
      current.current = controller;
      setState({ ...IDLE, busy: true });
      work(controller.signal).then(
        (result) => {
          if (controller.signal.aborted) return;
          setState(IDLE);
          done(result);
        },
        (error: unknown) => {
          if (!controller.signal.aborted) setState({ busy: false, problem: toProblem(error), retry: start });
        }
      );
    };
    start();
  }, []);

  useEffect(() => () => current.current?.abort(), []);

  return { ...state, run, reset };
}
