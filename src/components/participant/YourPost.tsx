"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PRIMARY } from "@/components/organiser/ui";
import { Picture } from "@/components/post/Picture";
import { PLATFORM } from "@/components/post/platforms";
import { writtenPost, type WrittenPost } from "@/components/post/visit-store";
import { postStep } from "./links";
import type { MyBadge } from "./participant-api";

const THUMB = 168;

/** The post on this phone for a badge, and what to do with it next. */
export function useYourPost({ cardId, event, status }: MyBadge) {
  const [post, setPost] = useState<WrittenPost | null>(null);
  // Read after the page has loaded, like everything on the phone.
  useEffect(() => setPost(writtenPost(cardId, event.id)), [cardId, event.id]);
  const approved = status === "valid";
  const step = approved && post ? postStep(cardId, event.id) : null;
  const next: { href: string; label: string } = step ?? { href: approved ? `/app/participant/post/${cardId}` : `/post?event=${event.id}`, label: post ? "Open your post" : "Make your post" };
  return { post, next };
}

/** The post that goes with a badge: the one on this phone, or a way to make it. */
export function YourPost({ badge, origin, barOnPhone = false }: {
  badge: MyBadge;
  origin: string;
  /** The button is at the bottom of the screen on a phone, so it is left out here. */
  barOnPhone?: boolean;
}) {
  const { event, status } = badge;
  const { post, next } = useYourPost(badge);
  const approved = status === "valid";

  let words = approved ? "Talk for 20 seconds about the event. Your badge goes on the picture." : "Talk for 20 seconds while you wait. You can add your badge once it’s approved.";
  if (post) words = !approved ? "You can share it now, or add your badge once it’s approved." : post.design.template === "badge" ? "Your badge is on it." : "Your badge can go on it now.";

  const { width, height } = post ? PLATFORM[post.platform] : { width: 1, height: 1 };
  const holder = post && { languageCode: post.language, fullNameEn: post.name || badge.fullNameEn, fullNameNative: post.nameNative || badge.fullNameNative, fields: {} };
  return (
    <section aria-label={`Your post about ${event.name}`} className="hand-drawn flex flex-wrap items-center gap-x-7 gap-y-5 bg-signal p-5 sm:p-7">
      {post && holder && (
        // The real picture made small. Its words are read out below, so it is only a picture here.
        <div aria-hidden="true" inert className="shrink-0 overflow-hidden rounded-lg border-2 border-ink" style={{ width: THUMB, height: Math.min(THUMB * 1.25, (THUMB * height) / width) }}>
          <div style={{ width, height, transform: `scale(${THUMB / width})`, transformOrigin: "0 0" }}>
            <Picture design={post.design} platform={post.platform} facts={{ event, holder, headline: post.text.headline, detail: post.text.detail, site: `${origin.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/post` }} />
          </div>
        </div>
      )}
      <div className="min-w-[12rem] flex-1">
        <h3 className="font-display text-3xl leading-tight">{post ? "Your post" : "Tell people about it"}</h3>
        {post && <p className="mt-1.5 text-lg font-semibold leading-snug wrap-anywhere">{post.text.headline}</p>}
        <p className="mt-1.5 max-w-[44ch] text-lg leading-snug">{words}</p>
        <Link href={next.href} className={`${PRIMARY} mt-4 ${barOnPhone ? "max-md:hidden" : ""}`}>{next.label}</Link>
      </div>
    </section>
  );
}
