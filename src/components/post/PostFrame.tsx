import type { ReactNode } from "react";
import { htmlLang } from "@/lib/languages";
import type { Platform, Voice } from "@/lib/post/posts";
import type { LanguageCode } from "@/types/pramaan";
import { PLATFORM } from "./platforms";

const STYLE: Record<Platform, { bar: string; body: string; captionFirst: boolean; width: string }> = {
  linkedin: { bar: "bg-cobalt text-white", body: "bg-white", captionFirst: true, width: "max-w-[27rem]" },
  whatsapp: { bar: "bg-[#0b5f43] text-white", body: "bg-[#e3f6dc]", captionFirst: false, width: "max-w-[19rem]" },
  x: { bar: "bg-ink text-white", body: "bg-white", captionFirst: true, width: "max-w-[27rem]" },
  instagram: { bar: "bg-rani text-ink", body: "bg-white", captionFirst: false, width: "max-w-[27rem]" },
};

/** Roughly how the post will look, with the caption cut where the platform cuts it. */
export function PostFrame({ platform, name, caption, voice, language, link, whole = false, children }: {
  platform: Platform;
  name: string;
  caption: string;
  voice: Voice;
  language: LanguageCode;
  /** As it shows in the post, or null when the platform gets none. */
  link: string | null;
  /** The caption to its end, as it reads after someone taps "more". */
  whole?: boolean;
  children: ReactNode;
}) {
  const style = STYLE[platform];
  const letters = [...caption.trim()];
  const folded = !whole && letters.length > PLATFORM[platform].folds;
  // Cut between words, so half a hashtag is never left over.
  const start = letters.slice(0, PLATFORM[platform].folds).join("").replace(/\s+\S*$/, "");
  const words = (
    <p lang={voice === "native" ? htmlLang(language) : "en"} className={`whitespace-pre-wrap px-4 py-3 leading-snug wrap-anywhere ${voice === "native" ? "font-native" : ""}`}>
      {platform === "instagram" && <span className="font-semibold">{name} </span>}
      {folded ? start : caption.trim()}
      {folded && <span className="font-brand text-ink-soft"> … more</span>}
      {link && !folded && <span className="mt-1 block font-brand text-cobalt">{link}</span>}
    </p>
  );
  return (
    <figure className={`mx-auto w-full overflow-hidden rounded-xl border-2 border-ink text-ink ${style.width} ${style.body}`}>
      <figcaption className={`flex items-baseline justify-between gap-3 px-4 py-2 ${style.bar}`}>
        <span className="min-w-0 truncate font-semibold">{name}</span>
        <span className="shrink-0">{PLATFORM[platform].name}</span>
      </figcaption>
      {style.captionFirst && words}
      {children}
      {!style.captionFirst && words}
    </figure>
  );
}
