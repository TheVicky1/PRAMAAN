"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** A twentieth of a second of silence, as a WAV file. */
const SILENCE = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${"gICA".repeat(133)}`;

function toUrl(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

/**
 * One player for the whole page. Phones only allow sound that starts in a tap,
 * so `unlock` plays silence during the tap and the same player can speak later.
 */
export function usePlayer() {
  const player = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const element = useCallback(() => {
    if (!player.current) {
      const audio = new Audio();
      audio.onplaying = () => setPlaying(!audio.src.startsWith("data:"));
      audio.onpause = audio.onended = audio.onerror = () => setPlaying(false);
      player.current = audio;
    }
    return player.current;
  }, []);

  const stop = useCallback(() => player.current?.pause(), []);

  const unlock = useCallback(() => {
    const audio = element();
    audio.src = SILENCE;
    audio.play().catch(() => undefined);
  }, [element]);

  /** If the browser still refuses, the Hear it button is there to press. */
  const play = useCallback((base64: string) => {
    const audio = element();
    if (url.current) URL.revokeObjectURL(url.current);
    try {
      url.current = toUrl(base64);
    } catch {
      return;
    }
    audio.src = url.current;
    audio.play().catch(() => setPlaying(false));
  }, [element]);

  useEffect(() => () => {
    player.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  return { playing, play, stop, unlock };
}
