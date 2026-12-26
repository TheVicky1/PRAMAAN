"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

export function ClipButton({
  src,
  label,
  large = false,
  onHeard,
}: {
  src: string;
  label: string;
  large?: boolean;
  /** Called once the clip has played to the end. */
  onHeard?: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    // Only one clip at a time, so names are never mixed up.
    document.querySelectorAll("audio").forEach((other) => other !== el && other.pause());
    el.currentTime = 0;
    setFailed(false);
    try {
      await el.play();
    } catch {
      setFailed(true);
    }
  }

  const Icon = playing ? Pause : Play;
  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        className={`inline-flex items-center justify-center gap-3 rounded-full bg-[#1b1642] font-semibold text-white hover:bg-[#2f44e0] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#2f44e0] ${
          large ? "min-h-16 px-8 text-xl" : "min-h-12 px-5 text-base"
        }`}
      >
        <Icon aria-hidden="true" className={large ? "size-7" : "size-5"} />
        {playing ? "Stop" : label}
      </button>
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          onHeard?.();
        }}
      />
      {failed && (
        <p role="alert" className="mt-2 font-medium text-[#b93a20]">
          The sound did not play. Check your volume and tap again.
        </p>
      )}
    </div>
  );
}
