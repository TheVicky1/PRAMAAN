import type { ReactNode } from "react";
import { LANGUAGE_SAMPLES } from "@/components/marketing/language-samples";
import { htmlLang } from "@/lib/languages";
import type { EventConfig, LanguageCode } from "@/types/pramaan";
import { readableText } from "./badge-colors";
import { fieldLabel, isNameField } from "./badge-designs";
import { safeLayout } from "@/lib/events/layout-safety";
import { EditableSlot, type BadgeEditorActions } from "./EditableSlot";

const SAMPLE_VALUES: [RegExp, string][] = [
  [/college|school|university|institute/i, "Govt. Arts College"],
  [/blood/i, "B+"],
  [/team|group/i, "Team Vaigai"],
  [/year|batch|class/i, "Third year"],
  [/course|branch|department|dept|stream/i, "Computer Science"],
  [/company|organi[sz]ation/i, "Vaigai Labs"],
];

type PreviewEvent = Pick<EventConfig, "name" | "themeConfig" | "logoUrl">;

const WEAVE_COUNT = 20;
const WEAVE_PATH = Array.from({ length: WEAVE_COUNT }, (_, x) => `M${x} 1L${x + 0.5} 0L${x + 1} 1z`).join("");

/** A row of triangles, like the border of a handloom sari. */
function Weave({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${WEAVE_COUNT} 1`} preserveAspectRatio="none" className="mt-2 block h-2.5 w-full">
      <path d={WEAVE_PATH} fill={color} />
    </svg>
  );
}

/** Pill slot punch at the top of modern conference passes. */
function PunchSlot({ color = "rgba(255,255,255,0.85)" }: { color?: string }) {
  return (
    <div aria-hidden="true" className="mx-auto mb-3 h-2 w-12 rounded-full" style={{ background: color }} />
  );
}

/** Halftone radial dot burst for the Stub ticket pass. */
function HalftoneBurst({ color }: { color: string }) {
  const dots: { cx: number; cy: number; r: number }[] = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const dx = col - 4.5;
      const dy = row - 2.5;
      const dist = Math.hypot(dx, dy);
      if (dist < 4.3) dots.push({ cx: 10 + col * 14, cy: 10 + row * 14, r: Math.max(1.4, 4.4 - dist * 0.72) });
    }
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 110 110" className="pointer-events-none absolute right-2 top-3 size-28 opacity-90">
      {dots.map((d, i) => <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill={color} />)}
    </svg>
  );
}

/** Geometric kolam / diamond lattice motif for the Kaarigari craft badge. */
function KolamMotif({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className="mx-auto my-2 size-28">
      <g fill="none" stroke={color} strokeWidth="1.2" opacity="0.9">
        {[0, 1, 2, 3].map((i) => (
          <line key={`a${i}`} x1={60 - i * 14} y1={10 + i * 14} x2={110 - i * 14} y2={60 + i * 14} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <line key={`b${i}`} x1={60 + i * 14} y1={10 + i * 14} x2={10 + i * 14} y2={60 + i * 14} />
        ))}
        <polygon points="60,8 112,60 60,112 8,60" strokeWidth="1.4" />
        <polygon points="60,24 96,60 60,96 24,60" />
        <polygon points="60,40 80,60 60,80 40,60" />
      </g>
      {[26, 43, 60, 77, 94].map((x, idx) => (
        <circle key={idx} cx={x} cy={60} r="1.8" fill={color} />
      ))}
      {[26, 43, 77, 94].map((y, idx) => (
        <circle key={idx} cx={60} cy={y} r="1.8" fill={color} />
      ))}
    </svg>
  );
}

/** Bauhaus quarter-circle mosaic for the Generative art badge. */
function BauhausMosaic({ primary, accent }: { primary: string; accent: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 132" preserveAspectRatio="xMidYMid slice" className="block h-32 w-full">
      <rect width="320" height="132" fill="#e8edff" />
      <path d="M0 0 H80 A80 80 0 0 1 0 80 Z" fill={primary} />
      <path d="M80 0 H160 V80 A80 80 0 0 1 80 0 Z" fill={accent} />
      <circle cx="200" cy="40" r="40" fill={primary} />
      <path d="M240 0 H320 V80 H240 Z" fill={accent} />
      <path d="M240 0 A80 80 0 0 1 320 80 H240 Z" fill={primary} />
      <path d="M0 132 A66 66 0 0 1 66 66 V132 Z" fill={accent} />
      <circle cx="120" cy="100" r="32" fill={primary} />
      <path d="M160 132 H240 A80 80 0 0 0 160 52 Z" fill={accent} />
      <circle cx="280" cy="106" r="24" fill="#93c5fd" />
    </svg>
  );
}

/** Zig-zag double neon stripe for the VIP concert Pass badge. */
function WaveStrip({ color }: { color: string }) {
  const zigzag = Array.from({ length: 16 }, (_, i) => `${i * 20},14 ${i * 20 + 10},3`).join(" ") + " 320,14";
  return (
    <svg aria-hidden="true" viewBox="0 0 320 18" preserveAspectRatio="none" className="block h-4 w-full">
      <polyline points={zigzag} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Scalloped seal stamp for Diagonal and Sticker badges. */
function SealBadge({ bg, fg, text }: { bg: string; fg: string; text: string }) {
  const clean = text.trim() || "PASS";
  const fontSize = clean.length > 10 ? "text-[6.5px] tracking-tight" : clean.length > 7 ? "text-[7.5px] tracking-normal" : "text-[9px] tracking-wide";
  return (
    <div
      aria-hidden="true"
      className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed px-1.5 text-center font-extrabold uppercase leading-tight shadow-sm"
      style={{ background: bg, color: fg, borderColor: fg }}
    >
      <span className={`max-w-full break-words ${fontSize}`}>{clean.slice(0, 18)}</span>
    </div>
  );
}

/** One line per part, for the narrow top of an arch. The surname goes last. */
const nameLines = (name: string) => {
  const words = name.split(" ").filter(Boolean);
  return words.length < 2 ? words : [words.slice(0, -1).join(" "), words[words.length - 1]];
};

export interface BadgeHolder {
  languageCode: LanguageCode;
  fullNameEn: string;
  fullNameNative: string;
  fields: Record<string, string>;
}

/** A badge drawn from an event's theme, with a made-up holder unless one is given. */
export function BadgePreview({ event, issuerName, sampleLanguage = "ta-IN", holder, hideDetails = false, footer, editable }: {
  event: PreviewEvent;
  issuerName: string;
  /** Script for the made-up holder when the event has no fixed language. */
  sampleLanguage?: LanguageCode;
  holder?: BadgeHolder;
  /** Leaves out everything but the name, for pictures that get posted. */
  hideDetails?: boolean;
  /** Goes under the issuer, such as a QR code. */
  footer?: ReactNode;
  /** Enables Figma/Canva-style drag, inline edit, and delete strictly in the Badge Preview studio. */
  editable?: BadgeEditorActions;
}) {
  const { primaryColor, accentColor, badgeStyle, fields, hostName, partnerLogos = [] } = event.themeConfig;
  const layout = safeLayout(event.themeConfig.layout ?? {});
  // Outside the editor the name and the issuer stay where the design puts them, so neither can be pushed off the card.
  const placed = (id: "name" | "issuer") => (!editable && layout[id] ? { ...layout[id], x: 0, y: 0 } : layout[id]);
  const language = holder?.languageCode ?? event.themeConfig.language ?? sampleLanguage;
  const onPrimary = readableText(primaryColor);
  const onAccent = readableText(accentColor);
  const person = LANGUAGE_SAMPLES[language];
  const nameNative = holder ? holder.fullNameNative : person.nameNative.join(" ");
  const nameEn = holder ? holder.fullNameEn : person.nameEn.join(" ");
  const centred = badgeStyle === "classic" || badgeStyle === "arch";
  const shown = fields.filter((field) => !hideDetails && !isNameField(field) && (!holder || holder.fields[field]));
  const customBlocks = Object.entries(layout).filter(([key, item]) => key.startsWith("custom:") && !item.hidden);

  const valueOf = (field: string) => {
    if (holder) return holder.fields[field];
    if (/role|type|category/i.test(field)) return person.role;
    if (/city|town|place/i.test(field)) return person.city;
    return SAMPLE_VALUES.find(([pattern]) => pattern.test(field))?.[1] ?? "Sample";
  };

  const roleField = fields.find((field) => /role|type|category/i.test(field));
  // On real badges use only the holder's own role (never sample person.role or preview layout text); hide entirely when hideDetails is set.
  const roleText = hideDetails
    ? ""
    : holder
      ? (roleField ? holder.fields[roleField]?.trim() ?? "" : "")
      : (layout["role-tag"]?.text ?? ((roleField ? valueOf(roleField) : undefined) || person.role || "Participant"));
  const yearLabel = "2026";
  const roleTag = (children: ReactNode, className = "") =>
    roleText ? (
      <EditableSlot id="role-tag" label="Role tag" item={layout["role-tag"]} editable={editable} editableText={roleText} className={className}>
        {children}
      </EditableSlot>
    ) : null;

  const logo = event.logoUrl && (
    <EditableSlot id="logo" label="Logo" item={layout.logo} editable={editable} className="shrink-0">
      {/* A plain img: logos are data URLs or come from any website, which next/image refuses. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={event.logoUrl} alt="" draggable={false} className="size-12 shrink-0 rounded-md bg-white object-contain p-1" />
    </EditableSlot>
  );
  const titleText = layout.title?.text ?? (event.name.trim() || "Your event");
  const title = (
    <EditableSlot id="title" label="Event title" item={layout.title} editable={editable} editableText={titleText} className="min-w-0 wrap-anywhere">
      <p className="font-display text-2xl leading-tight">{titleText}</p>
      {hostName && <p className="mt-0.5 leading-snug">{hostName}</p>}
    </EditableSlot>
  );
  // Never allow a preview text override to replace a real participant's English name.
  const displayEn = holder ? nameEn : (layout.name?.text ?? nameEn);
  const name = (
    <EditableSlot id="name" label="Holder name" item={placed("name")} editable={editable} removable={false} editableText={displayEn} className="wrap-anywhere">
      <p lang={htmlLang(language)} className="font-native text-[clamp(1rem,14cqw-1rem,2rem)] font-bold leading-[1.35]">
        {/* An arch is narrow at the top, so the surname gets its own line. */}
        {badgeStyle === "arch" ? nameLines(nameNative).map((part, index) => <span key={index} className="block">{part}</span>) : nameNative}
      </p>
      <p className="text-xl font-medium">{displayEn !== nameNative && displayEn}</p>
    </EditableSlot>
  );
  const details = shown.length > 0 && (
    <dl className={`mt-5 flex flex-wrap gap-x-7 gap-y-3 leading-tight ${centred ? "justify-center" : ""}`}>
      {shown.map((field) => {
        const slotId = `field:${field}`;
        const slotItem = layout[slotId];
        const displayLabel = slotItem?.text ?? fieldLabel(field);
        return (
          <EditableSlot key={field} id={slotId} label={displayLabel} item={slotItem} editable={editable} editableText={displayLabel} className="min-w-0 wrap-anywhere">
            <dt>{displayLabel}</dt>
            <dd className="text-lg font-semibold">{valueOf(field)}</dd>
          </EditableSlot>
        );
      })}
    </dl>
  );
  const customElements = customBlocks.length > 0 && (
    <div className={`mt-3 flex flex-wrap gap-2 ${centred ? "justify-center" : ""}`}>
      {customBlocks.map(([id, item]) => (
        <EditableSlot key={id} id={id} label="Custom text" item={item} editable={editable} editableText={item.text ?? "Custom label"} className="inline-block">
          <p className="text-base font-semibold leading-snug">{item.text ?? "Custom label"}</p>
        </EditableSlot>
      ))}
    </div>
  );
  const partnerElements = partnerLogos.length > 0 && (
    <div className={`mt-4 flex flex-wrap items-center gap-2.5 ${centred ? "justify-center" : ""}`}>
      {partnerLogos.map((src, index) => {
        const slotId = `partner-logo:${index}`;
        return (
          <EditableSlot key={slotId} id={slotId} label={`Partner ${index + 1}`} item={layout[slotId]} editable={editable} className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`Partner ${index + 1}`} draggable={false} className="size-9 rounded-md bg-white object-contain p-1 shadow-xs" />
          </EditableSlot>
        );
      })}
    </div>
  );
  const issuerLine = (
    <>
      {customElements}
      {partnerElements}
      <EditableSlot id="issuer" label="Issuer" item={placed("issuer")} editable={editable} removable={false} className="mt-6 wrap-anywhere">
        <p>Issued by {issuerName}</p>
      </EditableSlot>
    </>
  );
  const issuer = (
    <>
      {issuerLine}
      {footer}
    </>
  );

  const isSignature =
    badgeStyle === "naam" ||
    badgeStyle === "stub" ||
    badgeStyle === "editorial" ||
    badgeStyle === "kaarigari" ||
    badgeStyle === "roleblock" ||
    badgeStyle === "generative" ||
    badgeStyle === "terminal" ||
    badgeStyle === "sticker" ||
    badgeStyle === "diagonal" ||
    badgeStyle === "pass";

  const frame = (className: string, style: { background?: string; color?: string; borderColor?: string }, children: ReactNode) => (
    <div
      data-style={badgeStyle}
      onClick={editable ? () => editable.onSelect(null) : undefined}
      className={`@container mx-auto w-full max-w-[22rem] ${isSignature ? `flex flex-col ${hideDetails ? "" : "min-h-[32rem]"}` : ""} ${editable ? "overflow-visible" : "overflow-hidden"} rounded-2xl border-[3px] ${className}`}
      style={style}
    >
      {children}
    </div>
  );

  switch (badgeStyle) {
    case "naam":
      return frame("border-transparent p-6 shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <PunchSlot />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">{logo}{title}</div>
              <p className="mt-1 font-mono text-xs uppercase tracking-widest opacity-80">{yearLabel}</p>
            </div>
          </div>
          <div className="mt-10">{name}</div>
          <div className="my-5 border-t border-dashed opacity-45" style={{ borderColor: onPrimary }} />
          {details}
          <div className="mt-auto pt-5">
            {roleTag(
              <div
                className="rounded-md px-4 py-2 text-center font-mono text-xs font-extrabold uppercase tracking-[0.22em]"
                style={{ background: accentColor, color: onAccent }}
              >
                {roleText}
              </div>
            )}
            <div className="mt-2 font-mono text-xs uppercase tracking-wider opacity-85">{issuerLine}</div>
            {footer}
          </div>
        </>
      ));

    case "stub":
      return frame("border-ink shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="relative flex flex-1 flex-col overflow-hidden rounded-t-[13px] p-6 pb-5">
            <HalftoneBurst color={accentColor} />
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">{logo}{title}</div>
              <span className="font-mono text-xs opacity-75">{yearLabel}</span>
            </div>
            <div className="relative z-10 mt-10">{name}</div>
            <div className="relative z-10 mt-auto flex items-end justify-between gap-3 pt-5">
              <div className="min-w-0 flex-1">{details}</div>
              {roleTag(
                <span
                  className="inline-block shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest"
                  style={{ borderColor: onPrimary, color: onPrimary }}
                >
                  {roleText}
                </span>,
                "shrink-0"
              )}
            </div>
          </div>
          {/* Ticket stub perforated tear-off footer with transparent radial notches */}
          <div
            className="relative rounded-b-[13px] border-t-2 border-dashed px-6 py-4"
            style={{
              background: accentColor,
              color: onAccent,
              borderColor: primaryColor,
              WebkitMaskImage:
                "radial-gradient(circle 10px at 0 0, transparent 98%, #000 100%), radial-gradient(circle 10px at 100% 0, transparent 98%, #000 100%)",
              WebkitMaskComposite: "source-in",
              maskImage:
                "radial-gradient(circle 10px at 0 0, transparent 98%, #000 100%), radial-gradient(circle 10px at 100% 0, transparent 98%, #000 100%)",
              maskComposite: "intersect",
            }}
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] opacity-80">ADMIT ONE</p>
            <div className="mt-1 text-xs">{issuerLine}</div>
            {footer}
          </div>
        </>
      ));

    case "editorial":
      return frame("border-ink bg-[#f5f1e6] text-ink shadow-md", {}, (
        <div className="grid flex-1 grid-cols-[2.25rem_1fr]">
          <div
            aria-hidden="true"
            className="flex items-end justify-center rounded-l-[13px] pb-5 pt-4"
            style={{ background: primaryColor, color: onPrimary }}
          >
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] [writing-mode:vertical-rl] rotate-180">
              {titleText} / {yearLabel}
            </span>
          </div>
          <div className="flex flex-col rounded-r-[13px] p-5">
            <div className="flex items-center justify-between gap-2 border-b pb-2 text-xs" style={{ borderColor: `${primaryColor}33` }}>
              <div className="flex items-center gap-2">{logo}{title}</div>
            </div>
            <div className="mt-4 flex justify-end">
              {roleTag(
                <span
                  className="-rotate-2 inline-block rounded-md px-3 py-1 text-xs font-bold shadow-xs"
                  style={{ background: accentColor, color: onAccent }}
                >
                  {roleText}
                </span>
              )}
            </div>
            <div className="mt-8" style={{ color: primaryColor }}>{name}</div>
            <div className="my-5 h-0.5 w-full" style={{ background: primaryColor }} />
            <div className="mt-auto text-ink">{details}{issuer}</div>
          </div>
        </div>
      ));

    case "kaarigari":
      return frame("border-[#d9ccb2] bg-[#f7f1e3] text-ink shadow-md", {}, (
        <>
          <div className="rounded-t-[13px] px-6 pb-4 pt-5" style={{ background: primaryColor, color: onPrimary }}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">{logo}{title}</div>
              <span className="font-mono text-xs opacity-80">{yearLabel}</span>
            </div>
            <KolamMotif color={accentColor} />
          </div>
          <div className="flex flex-1 flex-col rounded-b-[13px] border-t-2 border-dashed px-6 py-5" style={{ borderColor: accentColor }}>
            <div style={{ color: primaryColor }}>{name}</div>
            {roleTag(
              <div className="mt-3 inline-block rounded-xs px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest" style={{ background: primaryColor, color: onPrimary }}>
                {roleText}
              </div>,
              "self-start"
            )}
            {details}
            <div className="mt-auto">{issuer}</div>
          </div>
        </>
      ));

    case "roleblock":
      return frame("border-transparent shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="rounded-t-[13px] px-5 pb-3 pt-4">
            <PunchSlot />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">{logo}{title}</div>
              <span className="font-mono text-xs opacity-85">{yearLabel}</span>
            </div>
          </div>
          <div className="mx-3 flex flex-1 flex-col rounded-lg bg-white p-5 text-ink shadow-xs">
            {name}
            {details}
            <div className="mt-auto">{issuer}</div>
          </div>
          {roleText ? (
            <div
              className="mt-3 rounded-b-[13px] px-5 py-3 text-center font-display text-2xl font-black italic uppercase tracking-wider"
              style={{ background: accentColor, color: onAccent }}
            >
              {roleTag(<span>{roleText}</span>)}
            </div>
          ) : (
            <div className="mt-3 h-3 rounded-b-[13px]" style={{ background: accentColor }} />
          )}
        </>
      ));

    case "generative":
      return frame("border-ink bg-[#faf8f4] text-ink shadow-md", {}, (
        <>
          <div className="relative">
            <div className="overflow-hidden rounded-t-[13px]">
              <BauhausMosaic primary={primaryColor} accent={accentColor} />
            </div>
            <div className="absolute bottom-2.5 right-3 z-20">
              {roleTag(
                <div
                  className="rounded-md px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider shadow-sm"
                  style={{ background: primaryColor, color: onPrimary }}
                >
                  {roleText}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-1 flex-col rounded-b-[13px] p-6">
            <div className="mb-3 flex items-center gap-2.5">{logo}{title}</div>
            {name}
            {details}
            <div className="mt-auto">{issuer}</div>
          </div>
        </>
      ));

    case "terminal":
      return frame("border-ink font-mono shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <div
            className="flex flex-1 flex-col rounded-t-[13px] p-6"
            style={{
              backgroundImage: "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
            <div className="flex items-center justify-between text-[11px] opacity-65">
              <span>+ badge/{yearLabel}</span>
              <span>01 of 01 +</span>
            </div>
            <div className="mt-3 flex items-center gap-2.5" style={{ color: accentColor }}>{logo}{title}</div>
            <p className="mt-5 text-xs opacity-65">~/pramaan $ whoami</p>
            <div className="mt-2">{name}</div>
            <div className="mt-2 text-sm opacity-90">{details}</div>
            <div className="mt-auto pt-2 text-xs opacity-75">{issuerLine}</div>
            {footer}
          </div>
          <div
            className="flex items-center justify-between rounded-b-[13px] px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.2em]"
            style={{ background: accentColor, color: onAccent }}
          >
            {roleTag(<span>{roleText}</span>)}
            <span className="ml-auto">{yearLabel}</span>
          </div>
        </>
      ));

    case "sticker":
      return frame("border-ink p-5 shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">{logo}{title}</div>
            <span
              className="grid size-12 shrink-0 rotate-6 place-items-center rounded-full border-2 border-ink font-mono text-xs font-black shadow-[3px_3px_0_#1b1642]"
              style={{ background: accentColor, color: onAccent }}
            >
              {yearLabel}
            </span>
          </div>
          <div className="mt-5 -rotate-1 rounded-xl border-2 border-ink bg-white p-4 text-ink shadow-[4px_4px_0_#1b1642]">
            {name}
          </div>
          {(details || roleText) && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              {details && (
                <div className="rounded-lg border-2 border-ink bg-white px-3 py-1.5 text-ink shadow-[3px_3px_0_#1b1642]">
                  {details}
                </div>
              )}
              {roleTag(
                <span
                  className="-rotate-2 inline-block rounded-md border-2 border-ink px-3 py-1 font-mono text-xs font-black uppercase tracking-wider shadow-[3px_3px_0_#1b1642]"
                  style={{ background: accentColor, color: onAccent }}
                >
                  {roleText}
                </span>
              )}
            </div>
          )}
          <div className="mt-auto pt-3 text-xs font-semibold">{issuerLine}</div>
          {footer}
        </>
      ));

    case "diagonal":
      return frame("border-ink bg-[#faf7f0] text-ink shadow-md", {}, (
        <>
          <div className="relative overflow-hidden rounded-t-[13px] px-6 pb-10 pt-5" style={{ background: primaryColor, color: onPrimary, clipPath: "polygon(0 0, 100% 0, 100% 72%, 0 100%)" }}>
            <div className="flex items-center gap-2.5">{logo}{title}</div>
            <p className="mt-1 font-mono text-xs opacity-85">{yearLabel}</p>
          </div>
          <div className="relative flex flex-1 flex-col rounded-b-[13px] px-6 pb-6 pt-2">
            <div className="absolute -top-11 right-4 z-20">
              {roleTag(<SealBadge bg={accentColor} fg={onAccent} text={roleText} />)}
            </div>
            <div className="mt-3">{name}</div>
            {details}
            <div className="mt-auto">{issuer}</div>
          </div>
        </>
      ));

    case "pass":
      return frame("border-ink shadow-md", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="rounded-t-[13px] px-6 pb-3 pt-4">
            <PunchSlot />
            <div className="flex items-center justify-between gap-2 text-xs opacity-80">
              <div className="flex items-center gap-2">{logo}{title}</div>
              <span className="font-mono">{yearLabel}</span>
            </div>
            {roleTag(
              <p
                className="mt-3 -rotate-2 font-display text-3xl font-black uppercase tracking-tight"
                style={{ color: accentColor }}
              >
                {roleText}
              </p>
            )}
          </div>
          <div className="border-y py-0.5" style={{ borderColor: accentColor, background: `${accentColor}22` }}>
            <WaveStrip color={accentColor} />
          </div>
          <div className="flex flex-1 flex-col rounded-b-[13px] p-6">
            {name}
            {details}
            <div className="mt-auto pt-4">
              <div className="inline-block rounded-md bg-white px-3.5 py-1.5 font-mono text-xs font-extrabold text-ink">
                PASS // {yearLabel}
              </div>
              <div className="mt-2 text-xs opacity-80">{issuerLine}</div>
              {footer}
            </div>
          </div>
        </>
      ));

    case "minimal":
      return frame("border-ink bg-white text-ink", {}, (
        <div className="rounded-[13px] border-l-[16px] p-6" style={{ borderColor: primaryColor }}>
          <div className="flex items-center gap-3">{logo}{title}</div>
          <div className="my-5 h-1.5 w-14" style={{ background: accentColor }} />
          {name}{details}{issuer}
        </div>
      ));

    case "classic":
      return frame("bg-white p-2.5 text-center text-ink", { borderColor: primaryColor }, (
        <div className="border-2 px-5 py-6" style={{ borderColor: accentColor }}>
          <div className="flex flex-col items-center gap-3">
            {logo}
            <div className="w-full px-4 py-2" style={{ background: primaryColor, color: onPrimary }}>{title}</div>
          </div>
          <div className="mt-6">{name}</div>
          {details}
          <div className="mt-6 border-t-2" style={{ borderColor: accentColor }} />
          {issuer}
        </div>
      ));

    case "woven":
      return frame("border-ink bg-white text-ink", {}, (
        <>
          <div className="rounded-t-[13px]" style={{ background: primaryColor, color: onPrimary }}>
            <div className="flex items-center gap-3 px-6 pb-5 pt-6">{logo}{title}</div>
            <Weave color={accentColor} />
          </div>
          <div className="px-6 pb-5 pt-6">{name}{details}{issuer}</div>
          <div className="overflow-hidden rounded-b-[13px] pt-px" style={{ background: primaryColor }}><Weave color={accentColor} /></div>
        </>
      ));

    case "arch":
      return frame("border-ink p-4 text-center", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="flex flex-col items-center gap-2 pb-4 pt-1">{logo}{title}</div>
          <div className="border-[5px] bg-white px-5 pb-6 pt-16 text-ink" style={{ borderColor: accentColor, borderRadius: "50% 50% 8px 8px / 6.5rem 6.5rem 8px 8px" }}>
            {name}{details}{issuer}
          </div>
        </>
      ));

    case "bold":
      return frame("border-ink p-6", { background: primaryColor, color: onPrimary }, (
        <>
          <div className="flex items-center gap-3">{logo}{title}</div>
          <div className="mb-6 mt-12 h-2.5 w-24" style={{ background: accentColor }} />
          {name}{details}{issuer}
        </>
      ));

    default:
      return frame("border-ink bg-white text-ink", {}, (
        <>
          <div className="flex items-center gap-3 rounded-t-[13px] border-b-[10px] px-6 pb-4 pt-5" style={{ background: primaryColor, color: onPrimary, borderColor: accentColor }}>{logo}{title}</div>
          <div className="p-6">{name}{details}{issuer}</div>
        </>
      ));
  }
}
