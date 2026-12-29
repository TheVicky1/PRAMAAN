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
  const issuer = (
    <>
      {customElements}
      {partnerElements}
      <EditableSlot id="issuer" label="Issuer" item={placed("issuer")} editable={editable} removable={false} className="mt-6 wrap-anywhere">
        <p>Issued by {issuerName}</p>
      </EditableSlot>
      {footer}
    </>
  );

  const frame = (className: string, style: { background?: string; color?: string; borderColor?: string }, children: ReactNode) => (
    <div
      data-style={badgeStyle}
      onClick={editable ? () => editable.onSelect(null) : undefined}
      className={`@container mx-auto w-full max-w-[22rem] ${editable ? "overflow-visible" : "overflow-hidden"} rounded-2xl border-[3px] ${className}`}
      style={style}
    >
      {children}
    </div>
  );

  switch (badgeStyle) {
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
