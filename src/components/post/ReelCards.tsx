import type { CSSProperties, ReactNode, Ref } from "react";
import { readableText } from "@/components/organiser/badge-colors";
import { fitSize, isIndian, type PictureFacts } from "./design";
import { TITLE_SPLIT } from "./motion";
import { FONT_STYLE } from "./Picture";

const INK = "#1b1642";
/** The size a card is drawn at before it is made into a picture. */
export const CARD_SIZE = { width: 960, height: 600 };

/** How high a line is, next to its letters. Indian scripts need room above and below. */
const lineHeight = (text: string) => (isIndian(text) ? 1.4 : 1.12);

/** The largest size at which the text fits a box, on as many lines as that takes. */
export const fillBox = (text: string, largest: number, width: number, height: number) =>
  Math.max(...[1, 2, 3, 4, 5, 6].map((lines) => Math.min(fitSize(text, largest, width, lines), height / (lines * lineHeight(text)))));

const words = (text: string, size: number, font: "painted" | "clean", more: CSSProperties = {}) => (
  <p style={{ margin: 0, ...FONT_STYLE[font], fontSize: size, lineHeight: lineHeight(text), textWrap: "balance", overflowWrap: "anywhere", ...more }}>{text}</p>
);

function Card({ background, ref, children }: { background: string; ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} style={CARD_SIZE}>
      {/* The colour is one level in, because a saved picture paints the outer level white. */}
      <div className="font-brand" style={{ ...CARD_SIZE, boxSizing: "border-box", padding: 60, background, color: readableText(background), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26, textAlign: "center" }}>
        {children}
      </div>
    </div>
  );
}

// eslint-disable-next-line @next/next/no-img-element -- it is made into a picture straight away
const Logo = ({ url, height }: { url: string; height: number }) => <img src={url} alt="" crossOrigin="anonymous" style={{ height, maxWidth: 520, objectFit: "contain" }} />;

/** The cards that turn in the middle of the video: the event, the big words, and the short line. */
export function reelCards({ event, headline, detail }: PictureFacts): ((ref: Ref<HTMLDivElement>) => ReactNode)[] {
  const { primaryColor, hostName } = event.themeConfig;
  const cards = [];
  if (event.name.trim()) {
    cards.push((ref: Ref<HTMLDivElement>) => (
      <Card key="event" ref={ref} background="#ffffff">
        {event.logoUrl && <Logo url={event.logoUrl} height={150} />}
        {words(event.name, fillBox(event.name, event.logoUrl ? 96 : 124, 820, event.logoUrl ? 200 : 320), "painted")}
        {hostName && words(hostName, fitSize(hostName, 40, 780, 2), "clean", { opacity: 0.75 })}
      </Card>
    ));
  }
  if (headline.trim()) cards.push((ref: Ref<HTMLDivElement>) => <Card key="headline" ref={ref} background={primaryColor}>{words(headline, fillBox(headline, 128, 840, 460), "painted")}</Card>);
  if (detail.trim()) cards.push((ref: Ref<HTMLDivElement>) => <Card key="detail" ref={ref} background={INK}>{words(detail, fillBox(detail, 84, 820, 460), "clean")}</Card>);
  return cards;
}

/** The end: whose post it is, and which event. Dark on white, because the white is taken out. */
export function ReelTitle({ facts, width, height, ref }: { facts: PictureFacts; width: number; height: number; ref?: Ref<HTMLDivElement> }) {
  const { event, holder, site } = facts;
  const room = width * 0.86;
  const { fullNameNative, fullNameEn } = holder;
  return (
    <div ref={ref} style={{ width, height, position: "relative", color: INK, textAlign: "center" }} className="font-brand">
      <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(1 - TITLE_SPLIT) * 100 + 1}%`, display: "flex", flexDirection: "column", alignItems: "center", gap: width * 0.008 }}>
        {words(fullNameNative || fullNameEn, fitSize(fullNameNative || fullNameEn, width * 0.17, room, 2), "painted", { maxWidth: room })}
        {fullNameNative && fullNameEn && fullNameEn !== fullNameNative && words(fullNameEn, fitSize(fullNameEn, width * 0.066, room, 1), "clean", { maxWidth: room })}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: `${TITLE_SPLIT * 100 + 1.5}%`, display: "flex", flexDirection: "column", alignItems: "center", gap: width * 0.02 }}>
        <div style={{ width: width * 0.16, height: width * 0.008, background: event.themeConfig.primaryColor }} />
        {event.logoUrl && <Logo url={event.logoUrl} height={width * 0.1} />}
        {event.name.trim() && words(event.name, fillBox(event.name, width * 0.06, room, width * 0.17), "painted", { maxWidth: room })}
      </div>
      <p style={{ position: "absolute", left: 0, right: 0, bottom: width * 0.035, margin: 0, fontSize: width * 0.028, opacity: 0.75 }}>Made by talking at {site}</p>
    </div>
  );
}
