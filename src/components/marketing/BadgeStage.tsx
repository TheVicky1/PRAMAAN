"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Phase } from "./badge-painter";
import type { SampleHolder } from "./content";
import FlatBadge from "./FlatBadge";
import { LATIN_FAMILY, SCRIPT_FAMILY } from "./fonts";
import SceneBoundary from "./SceneBoundary";

const BadgeScene = dynamic(() => import("./BadgeScene"), { ssr: false });

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function BadgeStage({ phase, holder }: { phase: Phase; holder: SampleHolder }) {
  const [use3d, setUse3d] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [inView, setInView] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const fonts = useMemo(
    () => ({ latin: LATIN_FAMILY, native: SCRIPT_FAMILY[holder.script] }),
    [holder.script]
  );

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setUse3d(!reduced && canUseWebGL());
  }, []);

  // The scene only simulates and draws while the stage is on screen.
  useEffect(() => {
    const node = stage.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setInView(entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  // If the scene fails at any point, go back to the flat badge for good.
  const onSceneError = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const show3d = use3d && !failed;

  return (
    <div className="pm-stage-inner" ref={stage}>
      <FlatBadge
        phase={phase}
        holder={holder}
        fonts={fonts}
        className={ready && show3d ? "pm-flat pm-flat-hidden" : "pm-flat"}
      />
      {show3d ? (
        <div className="pm-scene">
          <SceneBoundary onError={onSceneError}>
            <BadgeScene phase={phase} holder={holder} fonts={fonts} paused={!inView} onReady={onReady} />
          </SceneBoundary>
        </div>
      ) : null}
    </div>
  );
}
