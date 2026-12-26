"use client";

// Hero and the six-step walkthrough share one pinned badge. Scrolling the
// copy moves the badge through the steps.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Phase } from "./badge-painter";
import BadgeStage from "./BadgeStage";
import { HOLDERS, ROUTES, STEPS } from "./content";

export default function HeroWalkthrough() {
  const [phase, setPhase] = useState<Phase>(-1);
  const [holderIndex, setHolderIndex] = useState(0);
  const copy = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const blocks = copy.current?.querySelectorAll<HTMLElement>("[data-phase]");
    if (!blocks) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setPhase(Number((entry.target as HTMLElement).dataset.phase) as Phase);
          }
        }
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    blocks.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
  }, []);

  // In the hero the badge shows a new holder, in a new script, every few
  // seconds. Inside the walkthrough it stays on one person.
  useEffect(() => {
    if (phase !== -1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setHolderIndex((i) => (i + 1) % HOLDERS.length), 2800);
    return () => window.clearInterval(timer);
  }, [phase]);

  const holder = HOLDERS[holderIndex];

  return (
    <section className="pm-journey">
      <div className="pm-stage">
        <BadgeStage phase={phase} holder={holder} />
      </div>

      <div className="pm-copy" ref={copy}>
        <div className="pm-hero" data-phase={-1}>
          <h1>ID cards you create by talking, that get Indian names right.</h1>
          <p className="pm-lede">
            Speak in your own language or photograph a letter. You get a card with your name in
            English and in your script, and a QR that anyone can check, in under two minutes.
          </p>
          <div className="pm-actions">
            <Link className="pm-btn pm-btn-primary" href={ROUTES.organiser}>
              Enter PRAMAAN
            </Link>
            <Link className="pm-btn pm-btn-quiet" href={ROUTES.scoreboard}>
              View Agnipariksha scoreboard
            </Link>
          </div>
          <p className="pm-aside">
            On this badge now: {holder.nameEn}, in {holder.language}.{" "}
            <Link href={ROUTES.demo}>Make one as a participant</Link>
          </p>
        </div>

        <div id="how" className="pm-steps">
          <h2>How a card gets made</h2>
          <ol>
            {STEPS.map((step, i) => (
              <li key={step.title} data-phase={i} className={phase === i ? "pm-step pm-step-on" : "pm-step"}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <p className="pm-step-product">{step.product}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
