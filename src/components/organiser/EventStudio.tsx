"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isAlwaysShown } from "@/lib/events/layout-safety";
import { SUPPORTED_LANGUAGES, type BadgeLayout, type EventThemeConfig, type LanguageCode } from "@/types/pramaan";
import { BadgeLanyard } from "./BadgeLanyard";
import { BadgePreview } from "./BadgePreview";
import type { BadgeEditorActions } from "./EditableSlot";
import { DesignPicker } from "./DesignPicker";
import { DetailPicker } from "./DetailPicker";
import { LogoPicker } from "./LogoPicker";
import { BADGE_DESIGNS, addDetail, fieldLabel, type BadgeLook } from "./badge-designs";
import { OrganiserApiError, createEvent, previewTheme, toApiError } from "./organiser-api";
import { PRIMARY, SECONDARY, PageTitle, Problem, TextField } from "./ui";

const toHashtag = (text: string) => {
  const tag = text.replace(/[#\s]+/g, "");
  return tag ? `#${tag}` : null;
};

function explain(cause: unknown): OrganiserApiError {
  const problem = toApiError(cause);
  return problem.code === "GOV_ID_BLOCKED"
    ? new OrganiserApiError(`${problem.message} Remove it from this page to continue.`, problem.status, problem.code)
    : problem;
}

export function EventStudio({ issuerName }: { issuerName: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState("");
  const [hostName, setHostName] = useState("");
  const [look, setLook] = useState<BadgeLook>(() => {
    const { primaryColor, accentColor, badgeStyle } = BADGE_DESIGNS[0];
    return { primaryColor, accentColor, badgeStyle };
  });
  const [language, setLanguage] = useState<LanguageCode | "">("");
  const [details, setDetails] = useState<string[]>(["college", "role"]);
  const [logo, setLogo] = useState("");
  const [partnerLogos, setPartnerLogos] = useState<string[]>([]);
  const [layout, setLayout] = useState<BadgeLayout>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const customCounter = useRef(1);

  const [prompt, setPrompt] = useState("");
  /** The description behind the current design, when the AI made it. */
  const [usedPrompt, setUsedPrompt] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState("");
  const [aiError, setAiError] = useState<OrganiserApiError | null>(null);

  const [busy, setBusy] = useState<"design" | "create" | null>(null);
  const [error, setError] = useState<OrganiserApiError | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareLinkedin, setShareLinkedin] = useState(true);
  const [shareX, setShareX] = useState(true);
  const [postMessage, setPostMessage] = useState("");
  const postMessageEdited = useRef(false);

  const hasCustomLayout = Object.keys(layout).length > 0;
  const themeConfig: EventThemeConfig = {
    ...look,
    fields: ["name", ...details],
    ...(language && { language }),
    ...(hostName.trim() && { hostName: hostName.trim() }),
    ...(hasCustomLayout && { layout }),
    ...(partnerLogos.length > 0 && { partnerLogos }),
    shareConfig: {
      linkedin: shareLinkedin,
      x: shareX,
      ...(postMessage.trim() && { postMessage: postMessage.trim() }),
    },
  };

  const editor: BadgeEditorActions = {
    selectedId,
    onSelect: setSelectedId,
    onMove: (id, x, y) => {
      setLayout((prev) => ({ ...prev, [id]: { ...prev[id], x, y } }));
    },
    onEditText: (id, text) => {
      if (id === "title") {
        setName(text);
        setLayout((prev) => {
          const existing = prev.title;
          if (!existing) return prev;
          const rest = { ...existing };
          delete rest.text;
          return { ...prev, title: rest };
        });
        return;
      }
      setLayout((prev) => ({ ...prev, [id]: { ...prev[id], text } }));
    },
    onDelete: (id) => {
      if (isAlwaysShown(id)) return;
      setSelectedId(null);
      if (id.startsWith("custom:")) {
        setLayout((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        return;
      }
      setLayout((prev) => ({ ...prev, [id]: { ...prev[id], hidden: true } }));
    },
  };

  function addCustomText() {
    const id = `custom:${customCounter.current++}`;
    setLayout((prev) => ({ ...prev, [id]: { x: 0, y: 0, text: "Custom text" } }));
    setSelectedId(id);
  }

  function resetLayout() {
    setLayout({});
    setSelectedId(null);
  }

  function updatePartnerLogos(next: string[]) {
    setLayout((prev) => {
      const updated: BadgeLayout = {};
      for (const [key, val] of Object.entries(prev)) {
        if (!key.startsWith("partner-logo:")) updated[key] = val;
      }
      // Preserve each surviving partner logo's layout slot when another logo is removed.
      const usedOld = new Set<number>();
      next.forEach((src, newIndex) => {
        const oldIndex = partnerLogos.findIndex((item, idx) => item === src && !usedOld.has(idx));
        if (oldIndex !== -1) {
          usedOld.add(oldIndex);
          const oldSlot = prev[`partner-logo:${oldIndex}`];
          if (oldSlot) updated[`partner-logo:${newIndex}`] = oldSlot;
        }
      });
      return updated;
    });
    setPartnerLogos(next);
  }

  useEffect(() => {
    if (!shareModalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setShareModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareModalOpen, busy]);

  async function designFromPrompt() {
    const asked = prompt.trim();
    if (busy) return;
    setAiError(null);
    setAiMessage("");
    if (asked.length < 5) return setAiMessage("Describe the badge in a few words first.");
    setBusy("design");
    try {
      const { themeConfig: theme, generated } = await previewTheme({ name: name.trim(), prompt: asked });
      if (generated) {
        setLook({ primaryColor: theme.primaryColor.toLowerCase(), accentColor: theme.accentColor.toLowerCase(), badgeStyle: theme.badgeStyle });
        setDetails(theme.fields.reduce<string[]>(addDetail, []));
        setUsedPrompt(asked);
        setAiMessage("Your badge now follows this description. You can still change anything.");
      } else {
        setAiMessage("The AI could not be reached, so your badge has not changed. Pick a design above instead.");
      }
    } catch (cause) {
      setAiError(explain(cause));
    } finally {
      setBusy(null);
    }
  }

  function openShareModal() {
    if (busy || !formRef.current?.reportValidity()) return;
    if (!postMessageEdited.current) {
      setPostMessage(`Excited to be part of ${name.trim() || "this event"}! Here is my official badge.`);
    }
    setError(null);
    setShareModalOpen(true);
  }

  async function create() {
    if (busy || !formRef.current?.reportValidity()) return;
    const form = new FormData(formRef.current);
    setBusy("create");
    setError(null);
    try {
      const created = await createEvent({
        name: name.trim(),
        // The API keeps a description with every event.
        prompt: usedPrompt ?? `${fieldLabel(look.badgeStyle)} badge showing ${themeConfig.fields.join(", ")}`,
        themeConfig,
        logoUrl: logo.trim() || null,
        hashtag: toHashtag(String(form.get("hashtag"))),
        socialHandles: String(form.get("handles")).trim() || null,
      });
      // Stays busy while the next page loads, so the event can't be created twice.
      router.push(`/app/organiser/events/${created.id}`);
    } catch (cause) {
      setError(explain(cause));
      setBusy(null);
    }
  }

  return (
    <>
      <PageTitle>New event</PageTitle>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[6fr_5fr] lg:gap-14">
        {/* No button submits the form, so Enter in a field can't create an event by accident. */}
        <form ref={formRef} onInput={() => setError(null)} onSubmit={(event) => event.preventDefault()} className="min-w-0 space-y-8">
          <TextField id="event-name" label="Event name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          <TextField id="host-name" label="College or organisation (optional)" hint="Printed under the event name on every badge." maxLength={80} value={hostName} onChange={(event) => setHostName(event.target.value)} />

          <DesignPicker look={look} onChange={(next) => { setLook(next); setUsedPrompt(null); setAiMessage(""); }} />

          <div>
            <TextField id="prompt" label="Or describe your own" placeholder="Green and gold badge for alumni with batch and city" maxLength={500} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            <button type="button" onClick={designFromPrompt} disabled={busy !== null} className={`${SECONDARY} mt-3`}>
              {busy === "design" ? "Designing…" : "Design it for me"}
            </button>
            <p role="status" className="mt-2 text-lg empty:hidden">{aiMessage}</p>
            {aiError && <div className="mt-3"><Problem error={aiError} /></div>}
          </div>

          <div>
            <label htmlFor="language" className="text-lg font-semibold">Language on the badge</label>
            <p id="language-hint" className="text-ink-soft">Names are printed in this script and in English.</p>
            <div className="mt-1.5 rounded-lg border-2 border-ink bg-white px-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cobalt">
              <select id="language" aria-describedby="language-hint" value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode | "")} className="block w-full bg-white py-2.5 text-lg outline-none">
              <option value="">Each person&rsquo;s own language</option>
              {SUPPORTED_LANGUAGES.map(({ code, englishName, nativeName }) => (
                <option key={code} value={code}>{englishName} ({nativeName})</option>
              ))}
              </select>
            </div>
          </div>

          <DetailPicker details={details} onChange={setDetails} />
          <LogoPicker value={logo} onChange={setLogo} partnerLogos={partnerLogos} onPartnerLogosChange={updatePartnerLogos} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField id="hashtag" name="hashtag" label="Hashtag (optional)" placeholder="#SangamTechFest" maxLength={79} />
            <TextField id="handles" name="handles" label="Social handles (optional)" placeholder="@sangamfest" maxLength={200} />
          </div>
        </form>

        <section aria-labelledby="preview-heading" className="hand-drawn min-w-0 bg-mist p-5 sm:p-7 lg:sticky lg:top-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="preview-heading" className="text-lg font-semibold">Badge preview</h2>
              <p className="text-sm text-ink-soft">Drag any item to move · Double-click to edit · × to delete</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={addCustomText}
                className="rounded-lg border-2 border-ink bg-white px-2.5 py-1 text-sm font-semibold text-ink hover:bg-signal focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
              >
                + Add text
              </button>
              {hasCustomLayout && (
                <button
                  type="button"
                  onClick={resetLayout}
                  className="rounded-lg border-2 border-ink bg-white px-2.5 py-1 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                >
                  Reset layout
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center pb-3 pt-1">
            <BadgeLanyard primaryColor={look.primaryColor} accentColor={look.accentColor} />
            <div className="w-full">
              <BadgePreview event={{ name, logoUrl: logo.trim() || null, themeConfig }} issuerName={issuerName} editable={editor} />
            </div>
          </div>
          <div className="mt-6 space-y-4 text-center">
            <Problem error={error} />
            <button type="button" onClick={openShareModal} disabled={busy !== null} className={PRIMARY}>
              {busy === "create" ? "Creating event…" : "Create event"}
            </button>
          </div>
        </section>
      </div>

      {shareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-heading"
          className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4"
          onClick={() => { if (!busy) setShareModalOpen(false); }}
        >
          <div
            className="hand-drawn w-full max-w-lg bg-paper p-6 text-ink shadow-xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="share-modal-heading" className="font-display text-3xl leading-tight">
              Sharing options for participants
            </h2>
            <p className="mt-2 text-base text-ink-soft">
              Choose where participants can share their badge and write a starter post message they can edit.
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border-2 border-ink bg-white px-4 py-3">
                <div>
                  <p className="text-lg font-semibold">LinkedIn</p>
                  <p className="text-sm text-ink-soft">Show Share on LinkedIn with their badge &amp; post</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shareLinkedin}
                  aria-label="Toggle LinkedIn sharing"
                  onClick={() => setShareLinkedin((prev) => !prev)}
                  className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-ink transition-colors ${shareLinkedin ? "bg-ink" : "bg-mist"}`}
                >
                  <span className={`inline-block size-5 rounded-full bg-signal transition-transform ${shareLinkedin ? "translate-x-6" : "translate-x-0.5"}`} />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border-2 border-ink bg-white px-4 py-3">
                <div>
                  <p className="text-lg font-semibold">X (Twitter)</p>
                  <p className="text-sm text-ink-soft">Show Share on X with their badge &amp; post</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shareX}
                  aria-label="Toggle X sharing"
                  onClick={() => setShareX((prev) => !prev)}
                  className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-ink transition-colors ${shareX ? "bg-ink" : "bg-mist"}`}
                >
                  <span className={`inline-block size-5 rounded-full bg-signal transition-transform ${shareX ? "translate-x-6" : "translate-x-0.5"}`} />
                </button>
              </div>
            </div>

            <div className="mt-5">
              <label htmlFor="organiser-post-message" className="block text-lg font-semibold">
                Post message
              </label>
              <p className="text-sm text-ink-soft">
                Prefilled for participants when they share — they can still edit it before posting.
              </p>
              <textarea
                id="organiser-post-message"
                rows={3}
                maxLength={500}
                value={postMessage}
                onChange={(event) => {
                  postMessageEdited.current = true;
                  setPostMessage(event.target.value);
                }}
                placeholder="Excited to be part of this event! Here is my badge."
                className="mt-2 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 text-base leading-normal text-ink outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
              />
            </div>

            {error && <div className="mt-4"><Problem error={error} /></div>}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setShareModalOpen(false)}
                className={SECONDARY}
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={create}
                className={PRIMARY}
              >
                {busy === "create" ? "Creating event…" : "Confirm & create event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
