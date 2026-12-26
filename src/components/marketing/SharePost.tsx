"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SAMPLE_QR_PATH, SAMPLE_QR_SIZE } from "./sample-qr";
import { tiltHandlers } from "./tilt";

const PLATFORMS = ["LinkedIn", "WhatsApp", "X"] as const;
type Platform = (typeof PLATFORMS)[number];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
] as const;
type CaptionLanguage = (typeof LANGUAGES)[number]["code"];

const CAPTIONS: Record<Platform, Record<CaptionLanguage, string>> = {
  LinkedIn: {
    en: "I’m speaking at Sangam Tech Fest this February. My badge has my name in English and in Hindi, spelled right in both. See you there!",
    hi: "इस फ़रवरी मैं संगम टेक फ़ेस्ट में बोलने जा रही हूँ। मेरे बैज पर मेरा नाम अंग्रेज़ी और हिन्दी, दोनों में सही लिखा है। वहाँ मिलते हैं!",
  },
  WhatsApp: {
    en: "My Sangam Tech Fest badge is here! I’m speaking on 12 February. Are you coming?",
    hi: "मेरा संगम टेक फ़ेस्ट का बैज आ गया! मैं 12 फ़रवरी को बोल रही हूँ। आप आ रहे हैं?",
  },
  X: {
    en: "Speaking at Sangam Tech Fest this February, with my name spelled right in two scripts.",
    hi: "फ़रवरी में संगम टेक फ़ेस्ट में बोल रही हूँ, और बैज पर नाम दोनों लिपियों में सही है।",
  },
};

const PLATFORM_STYLE: Record<Platform, { bar: string; body: string }> = {
  LinkedIn: { bar: "bg-cobalt text-white", body: "bg-white" },
  WhatsApp: { bar: "bg-[#0b5f43] text-white", body: "bg-[#e3f6dc]" },
  X: { bar: "bg-ink text-white", body: "bg-white" },
};

function Choice<T extends string>({ legend, name, options, value, onChange }: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string; lang?: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer rounded-lg border-2 border-cream/50 px-4 py-2 text-lg font-semibold transition-colors hover:border-cream has-checked:border-ink has-checked:bg-signal has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cream">
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
            <span lang={option.lang} className={option.lang === "hi" ? "font-native" : undefined}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The card the post is made from. */
function SourceCard() {
  return (
    <div className="source-card absolute left-0 top-[9%] hidden w-[40%] sm:block">
      <div className="mx-auto hidden h-[14svh] w-6 lg:block border-x-[2.5px] border-ink bg-geru -mt-[13svh]" />
      <div className="hand-drawn overflow-hidden bg-white text-ink">
        <p className="border-b-[2.5px] border-ink bg-signal px-4 py-2.5 font-display text-lg">Sangam Tech Fest</p>
        <div className="p-4">
          <p lang="hi" className="font-native text-[clamp(1.4rem,3.6svh,2.1rem)] font-bold leading-[1.35]">ऐश्वर्या<br />मिश्रा</p>
          <p className="text-ink-soft">Aishwarya Mishra</p>
          <svg viewBox={`0 0 ${SAMPLE_QR_SIZE} ${SAMPLE_QR_SIZE}`} shapeRendering="crispEdges" className="mt-3 w-1/2 fill-ink">
            <path d={SAMPLE_QR_PATH} />
          </svg>
          <p className="mt-2 text-sm leading-tight text-ink-soft">Issued by Sangam Tech Fest</p>
        </div>
      </div>
    </div>
  );
}

/** The share image: the badge without its QR code or card number. */
function ShareImage() {
  return (
    <div className="post-badge hand-drawn relative overflow-hidden bg-signal text-ink">
      <div className="flex items-baseline justify-between gap-4 px-5 pb-2 pt-3">
        <p className="font-display text-[clamp(1.2rem,3svh,1.75rem)]">Sangam Tech Fest</p>
        <p className="whitespace-nowrap font-semibold">I&rsquo;m speaking!</p>
      </div>
      <div className="h-7 bg-[url(/art/border.svg)] bg-[length:auto_100%] bg-repeat-x" />
      <div className="bg-white px-5 pb-4 pt-2">
        <p lang="hi" className="whitespace-nowrap font-native text-[clamp(1.9rem,6.4svh,3.6rem)] font-bold leading-[1.4]">ऐश्वर्या मिश्रा</p>
        <p className="text-[clamp(1.1rem,2.8svh,1.6rem)] font-medium text-ink-soft">Aishwarya Mishra</p>
        <p className="mt-1 text-ink-soft">Issued by Sangam Tech Fest</p>
      </div>
    </div>
  );
}

export function SharePost() {
  const [platform, setPlatform] = useState<Platform>("LinkedIn");
  const [language, setLanguage] = useState<CaptionLanguage>("en");
  const [turns, setTurns] = useState(0);
  const [shown, setShown] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const caption = CAPTIONS[platform][language];
  const style = PLATFORM_STYLE[platform];

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShown(true);
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="share" aria-labelledby="share-heading" {...tiltHandlers} className="screen grid content-center gap-x-[5vw] gap-y-10 overflow-hidden bg-peacock px-5 py-14 font-brand text-cream sm:px-[5vw] lg:grid-cols-[1fr_1.05fr] lg:items-center lg:py-6">
      <div>
        <h2 id="share-heading" className="font-display text-[clamp(2.6rem,min(6.2vw,12svh),7rem)] leading-[1.03] text-balance">
          Your badge writes its own post
        </h2>
        <p className="mt-[2.4svh] max-w-[46ch] text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">
          As soon as your ID card is approved, PRAMAAN turns it into a picture
          and a caption about you. Choose where it goes and it opens there,
          ready to share.
        </p>
        <div className="mt-[3.4svh] flex flex-wrap gap-x-10 gap-y-5">
          <Choice
            legend="Where to post"
            name="post-platform"
            options={PLATFORMS.map((value) => ({ value, label: value }))}
            value={platform}
            onChange={(value) => { setPlatform(value); setTurns((n) => n + 1); }}
          />
          <Choice
            legend="Caption in"
            name="post-language"
            options={LANGUAGES.map(({ code, label }) => ({ value: code, label, lang: code }))}
            value={language}
            onChange={setLanguage}
          />
        </div>
        <p className="mt-[3.4svh] max-w-[46ch] text-lg leading-normal text-cream/90">
          The QR code and card number are left out of the picture, so nothing
          private gets posted.
        </p>
        <Link href="/participate/demo" className="hand-drawn mt-[3svh] inline-block bg-signal px-7 py-2.5 text-lg font-semibold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
          Make a sample badge
        </Link>
      </div>

      <div ref={stageRef} data-shown={shown} className="post-scene mx-auto w-full max-w-[min(54rem,104svh)] perspective-[1500px]">
        <p className="sr-only" aria-live="polite">Sample {platform} post by Aishwarya Mishra: {caption}</p>
        <div aria-hidden="true" className="tilt relative transform-3d">
          <SourceCard />
          <div key={turns} className={`relative ml-auto transform-3d sm:w-[76%] ${turns > 0 ? "motion-safe:animate-post-turn" : ""}`}>
            <div className={`post-card hand-drawn overflow-hidden text-ink transform-3d ${style.body}`}>
              <p className={`px-6 py-2.5 text-lg font-semibold ${style.bar}`}>Ready to post on {platform}</p>
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-full bg-geru text-xl font-bold text-white">A</span>
                  <span className="leading-tight">
                    <span className="block text-lg font-semibold">Aishwarya Mishra</span>
                    <span className="block text-ink-soft">Speaker, Lucknow</span>
                  </span>
                </div>
                <p lang={language} className={`mt-3 min-h-[4.6em] text-[clamp(1rem,2.3svh,1.25rem)] leading-normal ${language === "hi" ? "font-native" : ""}`}>
                  {caption} <span className="font-semibold text-cobalt">#SangamTechFest</span>
                </p>
                <div className="mt-3 transform-3d">
                  <ShareImage />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
