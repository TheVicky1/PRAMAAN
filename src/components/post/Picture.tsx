import type { CSSProperties, HTMLAttributes, Ref } from "react";
import { BadgePreview } from "@/components/organiser/BadgePreview";
import { contrast, readableText } from "@/components/organiser/badge-colors";
import type { Platform } from "@/lib/post/posts";
import { backgroundOf, isIndian, layersOf, unitOf, type Design, type FontId, type Layer, type PictureFacts } from "./design";
import { PLATFORM } from "./platforms";

const NATIVE_FACES =
  "var(--font-noto-devanagari), var(--font-noto-tamil), var(--font-noto-telugu), var(--font-noto-kannada), var(--font-noto-malayalam), var(--font-noto-bengali), var(--font-noto-gujarati), var(--font-noto-gurmukhi), var(--font-noto-odia)";

/** Any text can hold any script, so every face falls back to the ten native ones. */
export const FONT_STYLE: Record<FontId, CSSProperties> = {
  painted: { fontFamily: `var(--font-yatra), ${NATIVE_FACES}, serif`, fontWeight: 400 },
  clean: { fontFamily: `var(--font-anek-latin), ${NATIVE_FACES}, sans-serif`, fontWeight: 700 },
  wide: { fontFamily: `var(--font-anek-latin), ${NATIVE_FACES}, sans-serif`, fontWeight: 800, fontStretch: "125%" },
  book: { fontFamily: `Georgia, ${NATIVE_FACES}, serif`, fontWeight: 700 },
};

/** The width BadgePreview is drawn at before it is scaled up. */
const BADGE_WIDTH = 352;

function LayerView({ layer, facts, photo, unit, frame, extra }: {
  layer: Layer;
  facts: PictureFacts;
  photo: string | null;
  unit: number;
  frame: string;
  extra?: HTMLAttributes<HTMLDivElement>;
}) {
  const place: CSSProperties = {
    position: "absolute",
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    transform: `translate(-50%, -50%) rotate(${layer.turn ?? 0}deg)`,
  };
  const size = layer.size * unit;

  if (layer.kind === "photo") {
    return (
      <div {...extra} data-layer={layer.id} style={{ ...place, width: size, height: size, borderRadius: "50%", overflow: "hidden", border: `${unit}px solid ${frame}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- it is the person's own photo, straight from the phone */}
        {photo && <img src={photo} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
    );
  }
  if (layer.kind === "badge") {
    return (
      <div {...extra} data-layer={layer.id} style={{ ...place, width: BADGE_WIDTH, transform: `${place.transform} scale(${size / BADGE_WIDTH})` }}>
        <BadgePreview event={facts.event} issuerName={facts.event.issuerName} holder={facts.holder} hideDetails />
      </div>
    );
  }
  return (
    <div
      {...extra}
      data-layer={layer.id}
      style={{
        ...place,
        ...FONT_STYLE[layer.font],
        ...(layer.align ? { width: `${layer.width}%` } : { width: "max-content", maxWidth: `${layer.width}%` }),
        color: layer.color,
        fontSize: size,
        lineHeight: isIndian(layer.text) ? 1.4 : 1.14,
        textAlign: layer.align ?? "center",
        textWrap: "balance",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        ...(layer.strip && { background: layer.strip, padding: `${size * 0.14}px ${size * 0.42}px`, border: `${unit * 0.45}px solid #1b1642`, borderRadius: `${size * 0.5}px ${size * 0.2}px ${size * 0.45}px ${size * 0.22}px` }),
      }}
    >
      {layer.text}
    </div>
  );
}

const TEETH = 18;
const WEAVE = Array.from({ length: TEETH }, (_, x) => `M${x} 1L${x + 0.5} 0L${x + 1} 1z`).join("");

function Weave({ color, height, flip, style }: { color: string; height: number; flip?: boolean; style: CSSProperties }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${TEETH} 1`} preserveAspectRatio="none" style={{ position: "absolute", left: 0, width: "100%", height, transform: flip ? "scaleY(-1)" : undefined, ...style }}>
      <path d={WEAVE} fill={color} />
    </svg>
  );
}

/** The part of a template that can't be moved. */
function Backdrop({ design, facts, unit, background }: { design: Design; facts: PictureFacts; unit: number; background: string }) {
  const { primaryColor, accentColor } = facts.event.themeConfig;
  switch (design.template) {
    case "badge":
      return null;
    case "story": {
      // The first letter of their name in their own script, as large as the picture.
      const first = typeof Intl.Segmenter === "function" ? new Intl.Segmenter().segment(facts.holder.fullNameNative)[Symbol.iterator]().next().value?.segment : [...facts.holder.fullNameNative][0];
      return (
        <>
          <p aria-hidden="true" style={{ position: "absolute", right: unit * -6, bottom: unit * -8, margin: 0, ...FONT_STYLE.clean, fontSize: unit * 92, lineHeight: 1.3, color: readableText(background), opacity: 0.09 }}>{first}</p>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: unit * 2.6, background: accentColor }} />
        </>
      );
    }
    case "burst": {
      const rays = Array.from({ length: 14 }, (_, ray) => {
        const at = (part: number) => { const turn = ((ray + part) / 14) * Math.PI * 2; return `${50 + Math.cos(turn) * 160} ${40 + Math.sin(turn) * 160}`; };
        return `M50 40L${at(0)}L${at(0.5)}z`;
      }).join("");
      return (
        <>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}><path d={rays} fill={readableText(background)} opacity={0.08} /></svg>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "25%", background: primaryColor }} />
          <Weave color={primaryColor} height={unit * 5} style={{ bottom: "24.9%" }} />
        </>
      );
    }
    case "bubble":
      return (
        <>
          <div style={{ position: "absolute", left: "7%", right: "7%", top: "16%", bottom: design.photo ? "40%" : "33%", background: "#ffffff", border: `${unit * 0.7}px solid #1b1642`, borderRadius: unit * 7 }} />
          <svg aria-hidden="true" viewBox="0 0 10 10" style={{ position: "absolute", left: "15%", top: `calc(${design.photo ? 60 : 67}% - ${unit * 0.8}px)`, width: unit * 11, height: unit * 10 }}><path d="M0 0L1.500 9L8.500 0" fill="#ffffff" stroke="#1b1642" strokeWidth="0.64" strokeLinejoin="round" /></svg>
        </>
      );
    case "name":
      return (
        <>
          <Weave color={accentColor} height={unit * 5} flip style={{ top: 0 }} />
          <Weave color={accentColor} height={unit * 5} style={{ bottom: 0 }} />
        </>
      );
    case "poster":
      return (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "46%", background: primaryColor }} />
          <Weave color={primaryColor} height={unit * 5} style={{ bottom: "45.9%" }} />
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: unit * 2.5, background: accentColor }} />
        </>
      );
    case "note": {
      // A page from a notebook. It must never look like a badge, because anyone can make one.
      const line = unit * 7.5;
      const tape = (side: "left" | "right"): CSSProperties => ({ position: "absolute", [side]: "3%", top: "5.5%", width: unit * 20, height: unit * 6, background: accentColor, opacity: 0.92, transform: `rotate(${side === "left" ? -32 : 32}deg)` });
      return (
        <>
          <div style={{ position: "absolute", left: "7%", right: "7%", top: "7%", bottom: "7.5%", background: `repeating-linear-gradient(#fffdf6 0 ${line - unit * 0.3}px, #cfe0ee ${line - unit * 0.3}px ${line}px)` }} />
          <div style={tape("left")} />
          <div style={tape("right")} />
        </>
      );
    }
  }
}

/**
 * The picture that gets posted, at its real size in pixels. It takes no card id,
 * and shows no QR code or details. The editor shows the same thing scaled down,
 * so what people see is what they save.
 */
export function Picture({ design, facts, platform, ref, layerProps }: {
  design: Design;
  facts: PictureFacts;
  platform: Platform;
  ref?: Ref<HTMLDivElement>;
  /** Lets the editor make each layer movable. */
  layerProps?: (layer: Layer) => HTMLAttributes<HTMLDivElement>;
}) {
  const { width, height } = PLATFORM[platform];
  const unit = unitOf(platform);
  const background = backgroundOf(design, facts.event);
  const foot = design.template === "poster" || design.template === "burst" ? facts.event.themeConfig.primaryColor : background;
  const { accentColor } = facts.event.themeConfig;
  // The ring around a photo has to show on the background.
  const frame = contrast(accentColor, background) < 1.4 ? readableText(background) : accentColor;
  return (
    <div ref={ref} style={{ width, height }}>
      {/* The colour is one level in, because the saved picture paints the outer level white. */}
      <div className="font-brand" style={{ position: "relative", width, height, overflow: "hidden", background }}>
        <Backdrop design={design} facts={facts} unit={unit} background={background} />
        {layersOf(design, facts).map((layer) => (
          <LayerView key={layer.id} layer={layer} facts={facts} photo={design.photo} unit={unit} frame={frame} extra={layerProps?.(layer)} />
        ))}
        <p style={{ position: "absolute", left: 0, right: 0, bottom: unit * (design.template === "name" ? 5.6 : 2), textAlign: "center", fontSize: unit * 2.8, lineHeight: 1.2, color: readableText(foot), opacity: 0.8, pointerEvents: "none" }}>
          Made by talking at {facts.site}
        </p>
      </div>
    </div>
  );
}
