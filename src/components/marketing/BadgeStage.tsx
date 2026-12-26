"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { Phase } from "./badge-painter";
import type { SampleHolder } from "./content";
import FlatBadge from "./FlatBadge";
import { LATIN_FAMILY, SCRIPT_FAMILY } from "./fonts";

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
  const fonts = useMemo(
    () => ({ latin: LATIN_FAMILY, native: SCRIPT_FAMILY[holder.script] }),
    [holder.script]
  );

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setUse3d(!reduced && canUseWebGL());
  }, []);

  return (
    <div className="pm-stage-inner">
      <FlatBadge
        phase={phase}
        holder={holder}
        fonts={fonts}
        className={ready ? "pm-flat pm-flat-hidden" : "pm-flat"}
      />
      {use3d ? (
        <div className="pm-scene">
          <BadgeScene phase={phase} holder={holder} fonts={fonts} onReady={() => setReady(true)} />
        </div>
      ) : null}
    </div>
  );
}
