"use client";

import { useEffect, useState } from "react";

/** The round microphone. The same one on the badge, the post and every other page that listens. */
export function MicFace({ active, level, small = false, busy = false }: { active: boolean; level: number; small?: boolean; busy?: boolean }) {
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full text-white transition-colors ${small ? "size-14" : "size-44"} ${active ? "bg-geru" : "bg-ink group-hover:bg-cobalt"} ${busy ? "opacity-50" : ""}`}>
      {active && <span aria-hidden="true" className="absolute inset-0 rounded-full border-4 border-geru transition-transform duration-100 motion-reduce:hidden" style={{ transform: `scale(${1.08 + Math.min(level, 0.6) * (small ? 0.5 : 0.8)})` }} />}
      <svg aria-hidden="true" viewBox="0 0 48 48" className={small ? "size-7" : "size-20"} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        {active
          ? <rect x="14" y="14" width="20" height="20" rx="3" fill="currentColor" />
          : <><rect x="17" y="5" width="14" height="24" rx="7" fill="currentColor" /><path d="M10 23c0 8 6 13.500 14 13.500S38 31 38 23M24 37v7M17 44h14" /></>}
      </svg>
    </span>
  );
}

/** "prompt" means the browser is going to ask. Null when it does not say, as in some older browsers. */
function useMicPermission(): PermissionState | null {
  const [state, setState] = useState<PermissionState | null>(null);
  useEffect(() => {
    let left = false;
    let status: PermissionStatus | undefined;
    const tell = () => { if (!left && status) setState(status.state); };
    navigator.permissions?.query({ name: "microphone" as PermissionName }).then((found) => {
      status = found;
      status.addEventListener("change", tell);
      tell();
    }, () => undefined);
    return () => { left = true; status?.removeEventListener("change", tell); };
  }, []);
  return state;
}

/** Says why, before the browser asks. Quiet once the microphone is allowed. */
export function MicNote({ why }: { why: string }) {
  const state = useMicPermission();
  if (state === "prompt") return <span className="mt-1 block text-lg">{why} Tap Allow when you’re asked.</span>;
  if (state === "denied") return <span className="mt-1 block text-lg font-semibold">The microphone is blocked. Allow it in your browser’s settings for this site.</span>;
  return null;
}
