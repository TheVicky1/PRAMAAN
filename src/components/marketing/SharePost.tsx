"use client";

import { Mic } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { tiltHandlers } from "./tilt";

const SAID = "संगम टेक फ़ेस्ट में हमारी टीम ने बस का समय बताने वाला ऐप बनाया। डेमो बंद हो गया, पर दस मिनट में ठीक कर दिया।";

/** The four posts everyone gets at /post, made from the words above. */
const POSTS = [
  {
    id: "story",
    name: "The story",
    headline: "The demo died. We fixed it in ten minutes.",
    caption: "Our demo stopped working right in front of everyone. Ten minutes later it was back, showing bus times at Sangam Tech Fest.",
    picture: "bg-night text-white",
    bar: "bg-signal",
  },
  {
    id: "proud",
    name: "Proud",
    headline: "Our app tells you when the bus comes.",
    caption: "We built an app that shows bus times. The demo stopped once at Sangam Tech Fest. Ten minutes later it was working again.",
    picture: "bg-signal text-ink",
    bar: "bg-geru",
  },
  {
    id: "funny",
    name: "Funny",
    headline: "Our demo took an unplanned break.",
    caption: "We built an app so people don’t have to wait for the bus. Then everyone at Sangam Tech Fest had to wait ten minutes for the app.",
    picture: "bg-rani text-ink",
    bar: "bg-ink",
  },
  {
    id: "thanks",
    name: "Thank you",
    headline: "To my team: thank you for those ten minutes.",
    caption: "The demo stopped, and nobody in my team gave up. Thank you for fixing our bus app in ten minutes at Sangam Tech Fest.",
    picture: "bg-geru text-white",
    bar: "bg-signal",
  },
] as const;
type Post = (typeof POSTS)[number];

/** What the person said. The posts are made from it. */
function Spoken() {
  return (
    <div className="source-card absolute left-0 top-[4%] hidden w-[35%] sm:block">
      <div className="hand-drawn bg-white p-5 text-ink">
        <span className="grid size-12 place-items-center rounded-full bg-geru text-white"><Mic className="size-6" /></span>
        <p lang="hi" className="mt-3 font-native text-[clamp(1rem,2.4svh,1.3rem)] leading-[1.6]">{SAID}</p>
      </div>
    </div>
  );
}

function Picture({ post }: { post: Post }) {
  return (
    <div className={`post-badge hand-drawn relative overflow-hidden px-6 pb-4 pt-5 ${post.picture}`}>
      <div className={`absolute inset-y-0 left-0 w-2.5 ${post.bar}`} />
      <p className="font-display text-[clamp(1rem,2.4svh,1.35rem)]">Sangam Tech Fest</p>
      <p className="mt-2 min-h-[3.3em] font-display text-[clamp(1.6rem,4.6svh,2.7rem)] leading-[1.1] text-balance">{post.headline}</p>
      <p lang="hi" className="mt-3 font-native text-[clamp(1.1rem,2.9svh,1.6rem)] font-bold leading-[1.4]">ऐश्वर्या मिश्रा</p>
      <p className="font-medium">Aishwarya Mishra</p>
    </div>
  );
}

export function SharePost() {
  const [chosen, setChosen] = useState<Post["id"]>("story");
  const [turns, setTurns] = useState(0);
  const [shown, setShown] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const post = POSTS.find(({ id }) => id === chosen)!;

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
          Talk once, get four posts
        </h2>
        <p className="mt-[2.4svh] max-w-[46ch] text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">
          Say what happened at your event, for 20 seconds, in your own language.
          You get four finished pictures, each with a caption for LinkedIn,
          WhatsApp, X and Instagram. Want it shorter, or blue? Just say so.
        </p>
        <fieldset className="mt-[3.4svh]">
          <legend className="mb-3 text-[clamp(1.1rem,2.6svh,1.6rem)] leading-normal">Which one is you?</legend>
          <div className="flex flex-wrap gap-2">
            {POSTS.map(({ id, name }) => (
              <label key={id} className="cursor-pointer rounded-lg border-2 border-cream/50 px-3.5 py-1.5 text-lg font-semibold transition-colors hover:border-cream lg:py-[0.9svh] has-checked:border-ink has-checked:bg-signal has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cream">
                <input type="radio" name="post-style" value={id} checked={chosen === id} onChange={() => { setChosen(id); setTurns((n) => n + 1); }} className="sr-only" />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <Link href="/post" className="hand-drawn mt-[4svh] inline-block bg-signal px-8 py-3 text-xl font-semibold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal">
          Make your post
        </Link>
        <p className="mt-3 text-lg text-cream/90">You don&rsquo;t need a badge or an account.</p>
      </div>

      <div ref={stageRef} data-shown={shown} className="post-scene mx-auto w-full max-w-[min(54rem,104svh)] perspective-[1500px]">
        <p className="sr-only" aria-live="polite">Sample post, {post.name}: {post.headline} {post.caption}</p>
        <div aria-hidden="true" className="tilt relative transform-3d">
          <Spoken />
          <div key={turns} className={`relative ml-auto transform-3d sm:w-[64%] ${turns > 0 ? "motion-safe:animate-post-turn" : ""}`}>
            <div className="post-card hand-drawn overflow-hidden bg-white text-ink transform-3d">
              <p className="bg-ink px-6 py-2.5 text-lg font-semibold text-cream">Ready to post</p>
              <div className="p-5 sm:p-6">
                <p className="min-h-[6em] text-[clamp(1rem,2.3svh,1.25rem)] leading-normal">
                  {post.caption} <span className="font-semibold text-peacock">#SangamTechFest</span>
                </p>
                <div className="mt-3 transform-3d">
                  <Picture post={post} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
