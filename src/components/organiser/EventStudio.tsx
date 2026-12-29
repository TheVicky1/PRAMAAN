"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SUPPORTED_LANGUAGES, type EventThemeConfig, type LanguageCode } from "@/types/pramaan";
import { BadgePreview } from "./BadgePreview";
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

  const [prompt, setPrompt] = useState("");
  /** The description behind the current design, when the AI made it. */
  const [usedPrompt, setUsedPrompt] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState("");
  const [aiError, setAiError] = useState<OrganiserApiError | null>(null);

  const [busy, setBusy] = useState<"design" | "create" | null>(null);
  const [error, setError] = useState<OrganiserApiError | null>(null);

  const themeConfig: EventThemeConfig = {
    ...look,
    fields: ["name", ...details],
    ...(language && { language }),
    ...(hostName.trim() && { hostName: hostName.trim() }),
  };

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
          <LogoPicker value={logo} onChange={setLogo} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField id="hashtag" name="hashtag" label="Hashtag (optional)" placeholder="#SangamTechFest" maxLength={79} />
            <TextField id="handles" name="handles" label="Social handles (optional)" placeholder="@sangamfest" maxLength={200} />
          </div>
        </form>

        <section aria-labelledby="preview-heading" className="hand-drawn min-w-0 bg-mist p-5 sm:p-7 lg:sticky lg:top-4">
          <h2 id="preview-heading" className="text-lg font-semibold">Badge preview</h2>
          <p className="mb-5 text-ink-soft">With a made-up person.</p>
          <BadgePreview event={{ name, logoUrl: logo.trim() || null, themeConfig }} issuerName={issuerName} />
          <div className="mt-6 space-y-4 text-center">
            <Problem error={error} />
            <button type="button" onClick={create} disabled={busy !== null} className={PRIMARY}>
              {busy === "create" ? "Creating event…" : "Create event"}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
