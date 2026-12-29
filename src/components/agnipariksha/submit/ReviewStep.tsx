import { useEffect, useRef } from "react";
import { ActionBar } from "@/components/app/ActionBar";
import { PRIMARY } from "@/components/organiser/ui";
import { LINK, Notice } from "@/components/participate/ui";
import { VOLUNTEER_ITEMS } from "@/lib/agnipariksha/items";
import { htmlLang } from "@/lib/languages";
import { ActionLabel } from "./ActionLabel";
import { CONSENT_STEP, EMPTY_ANSWER, answerProblem, isBlank, type Draft } from "./draft";

export function ReviewStep({ draft, onOpen, onSend, onClear }: {
  draft: Draft;
  onOpen: (step: number) => void;
  onSend: () => void;
  onClear: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  const rows = VOLUNTEER_ITEMS.map((item) => {
    const answer = draft.answers[item.slot] ?? EMPTY_ANSWER;
    const blank = isBlank(answer);
    const missing = item.slot === "full_name" || !blank ? answerProblem(answer, draft.language) : null;
    return { ...item, answer, blank, missing };
  });
  const ready = rows.filter((row) => !row.blank && !row.missing).length;
  const blocked = rows.some((row) => row.missing);
  const yesNo = (allowed: boolean) => (allowed ? "Yes, you may publish them" : "No, keep them private");

  return (
    <div className="flex grow flex-col gap-6">
      <div>
        <h1 ref={heading} tabIndex={-1} className="font-display text-[clamp(2.25rem,5vw,3.25rem)] leading-tight outline-none">Check your answers</h1>
        <p className="mt-2 text-xl leading-snug">{ready === 1 ? "1 name is" : `${ready} names are`} ready to send.</p>
      </div>
      <ul className="grid border-t-2 border-line md:grid-cols-2 md:gap-x-12 xl:grid-cols-3">
        {rows.map(({ slot, title, answer, blank, missing }, index) => (
          <li key={slot} className="flex items-start justify-between gap-4 border-b-2 border-line py-3">
            <div className="min-w-0">
              <p className="text-ink-soft">{title}</p>
              {blank ? <p className="text-lg">Skipped</p> : (
                <p className="text-lg font-semibold wrap-anywhere">
                  <span lang={htmlLang(draft.language)} className="font-native">{answer.expectedNative}</span> <span className="font-medium">{answer.expectedEn}</span>
                </p>
              )}
              {missing && <p className="font-medium text-geru">{missing}</p>}
            </div>
            <button type="button" onClick={() => onOpen(index)} aria-label={`${blank ? "Add" : "Edit"}: ${title}`} className={LINK}>{blank ? "Add" : "Edit"}</button>
          </li>
        ))}
      </ul>
      <div className="text-lg leading-snug">
        <p><strong>Your names:</strong> {yesNo(draft.consentPublishName)}.</p>
        <p><strong>Your recordings:</strong> {yesNo(draft.consentPublishAudio)}.</p>
        <button type="button" onClick={() => onOpen(CONSENT_STEP)} className={LINK}>Change this</button>
      </div>
      {blocked && <Notice>Finish the names marked above, or remove them, before you send.</Notice>}
      <ActionBar>
        <div className="flex items-center gap-x-6">
        <button type="button" onClick={onSend} disabled={blocked} className={`${PRIMARY} max-md:grow disabled:cursor-not-allowed`}><ActionLabel id="send" language={draft.language} /></button>
        <button type="button" onClick={onClear} className={LINK}>Clear my answers</button>
        </div>
      </ActionBar>
    </div>
  );
}
