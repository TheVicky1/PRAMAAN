"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ActionBar } from "@/components/app/ActionBar";
import { fileName, saveFile, takePicture, toFile } from "@/components/card/export";
import { FOCUS, PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { toProblem } from "@/components/participate/participate-api";
import { LINK, Notice } from "@/components/participate/ui";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE } from "@/types/pramaan";
import { ANGLE_NAME, PLATFORMS, type Platform, type PostKind, type Voice } from "@/lib/post/posts";
import { change, hear, type About } from "./api";
import { Chips, DesignTools } from "./DesignTools";
import { addLayer, changeLayer, layersOf, newDesign, removeLayer, switchTemplate, FIRST_LOOK, type Design, type Layer, type LayerChange, type PictureFacts } from "./design";
import { Heading } from "./Heading";
import { applyChange, captionFor, tagsOf, type Made } from "./made";
import { Mic } from "./Mic";
import { MovingPost } from "./MovingPost";
import { readPhoto } from "./photo";
import { Picture } from "./Picture";
import { PictureEditor } from "./PictureEditor";
import { PLATFORM, lettersOver, openLink, postText } from "./platforms";
import { PostFrame } from "./PostFrame";
import { Clip, PostPreview } from "./PostPreview";
import { ScaledPicture } from "./ScaledPicture";
import { TalkingPost } from "./TalkingPost";

const IDEAS = ["Make it shorter", "Make it funnier", "Make it blue", "Another design"];

export function FinishStep({ made, canUndo, facts, angle, voice, about, platform, onPlatform, link, hasBadge, onMade, onUndo, onVoice }: {
  made: Made;
  canUndo: boolean;
  facts: PictureFacts;
  angle: PostKind;
  voice: Voice;
  about: About;
  platform: Platform;
  onPlatform: (platform: Platform) => void;
  /** Where people can make their own. Never a card's page. */
  link: string;
  hasBadge: boolean;
  /** Changes with the same group are undone together. */
  onMade: (change: (made: Made) => Made, group?: string | null) => void;
  onUndo: () => void;
  /** Set when the language can be changed right here. */
  onVoice?: ((voice: Voice) => void) | null;
}) {
  const { text, design } = made;
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [told, setTold] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [wantsPhoto, setWantsPhoto] = useState(false);
  const [message, setMessage] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [picture, setPicture] = useState<{ key: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [kind, setKind] = useState<"picture" | "video">("picture");
  // Undefined until somebody asks for a video, and null when this browser can't make one.
  const [video, setVideo] = useState<File | "making" | null>();
  const copyOfPicture = useRef<HTMLDivElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const captionBox = useRef<HTMLTextAreaElement>(null);
  const left = useRef(new AbortController());
  useEffect(() => {
    if (left.current.signal.aborted) left.current = new AbortController();
    const current = left;
    return () => current.current.abort();
  }, []);

  const shareConfig = facts.event.themeConfig?.shareConfig;
  const enabledPlatforms = useMemo(
    () =>
      PLATFORMS.filter((id) => {
        if (id === "linkedin" && shareConfig?.linkedin === false) return false;
        if (id === "x" && shareConfig?.x === false) return false;
        return true;
      }),
    [shareConfig?.linkedin, shareConfig?.x]
  );

  useEffect(() => {
    if (enabledPlatforms.length > 0 && !enabledPlatforms.includes(platform)) {
      onPlatform(enabledPlatforms[0]);
    }
  }, [enabledPlatforms, platform, onPlatform]);

  const caption = captionFor(text, platform, facts.event);
  const shape = PLATFORM[platform];
  const layer = editing && selected ? (layersOf(design, facts).find(({ id }) => id === selected) ?? null) : null;

  // Made early, because phones only open their share sheet straight after a tap.
  const pictureKey = useMemo(() => JSON.stringify([design, facts, platform]), [design, facts, platform]);
  useEffect(() => {
    let old = false;
    setFailed(false);
    const timer = setTimeout(async () => {
      try {
        const { canvas } = await takePicture(copyOfPicture.current!, shape.width);
        const file = await toFile(canvas, "image/png", fileName([facts.event.name || "my", shape.name, "post"], "png"));
        if (old) return;
        setPicture({ key: pictureKey, file });
        setCanShare(Boolean(navigator.canShare?.({ files: [file], text: "" })));
      } catch {
        if (!old) setFailed(true);
      }
    }, 350);
    return () => { old = true; clearTimeout(timer); };
  }, [pictureKey, shape, facts.event.name]);
  const file = picture?.key === pictureKey ? picture.file : null;
  const moving = kind === "video" && video !== null;
  /** What gets shared or saved. */
  const chosen = moving ? (video instanceof File ? video : null) : file;
  // Asked with an empty file while the video is being made, so the button does not come and go.
  const canSend = moving ? Boolean(navigator.canShare?.({ files: [video instanceof File ? video : new File([], "post.mp4", { type: "video/mp4" })], text: "" })) : canShare;
  const [thing, waiting] = moving ? ["video", "Making your video…"] : ["picture", "Getting the picture ready…"];

  const setDesign = (next: Design, group: string | null = null) => onMade((now) => ({ ...now, design: next }), group);

  const ask = async (given: File | string) => {
    const { signal } = left.current;
    setProblem(null);
    setTold("");
    setWantsPhoto(false);
    setBusy(typeof given === "string" ? "Changing it…" : "Listening…");
    try {
      const words = typeof given === "string" ? given : await hear(given, about.languageCode, signal);
      setBusy(`Changing it: “${words}”`);
      const changed = await change(about, voice, text, words, signal);
      if (signal.aborted) return;
      if (changed.post || changed.background || changed.design) {
        onMade((now) => applyChange(now, changed));
        setTold("Done.");
      }
      setWantsPhoto(changed.photo);
      setWish("");
    } catch (error) {
      if (!signal.aborted) setProblem(toProblem(error).message);
    } finally {
      if (!signal.aborted) setBusy(null);
    }
  };

  const addPhoto = async (chosen: File | undefined) => {
    if (!chosen) return;
    setProblem(null);
    try {
      const photo = await readPhoto(chosen);
      if (left.current.signal.aborted) return;
      onMade((now) => ({ ...now, design: { ...now.design, photo } }));
      setWantsPhoto(false);
      setTold("Your photo is in. It stays on this device.");
    } catch {
      setProblem("This photo could not be opened. Try a JPG or PNG.");
    }
  };

  const copy = () => navigator.clipboard.writeText(postText(platform, caption, link)).then(() => true, () => false);
  const share = async () => {
    // Some apps keep the picture and drop the caption, so it is copied too.
    void copy();
    setMessage("");
    try {
      await navigator.share({ files: [chosen!], text: postText(platform, caption, link) });
      setMessage("If your caption is missing, paste it. It’s copied.");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setMessage("Your phone could not open sharing. Use “Post on” or “Save” instead.");
    }
  };
  const open = async () => {
    window.open(openLink(platform, caption, link), "_blank", "noopener");
    if (chosen) saveFile(chosen);
    const copied = await copy();
    const saved = thing === "video" ? "Video" : "Picture";
    setMessage(copied ? `${saved} saved and caption copied. Add the ${thing} in ${shape.name}, and paste the caption if it’s empty.` : `${saved} saved. Your browser blocked copying, so copy the caption yourself.`);
  };
  const copyOnly = async () => {
    if (await copy()) setMessage("Caption copied.");
    else {
      setEditing(true);
      setMessage("Your browser blocked copying. Copy the caption from the box.");
      setTimeout(() => captionBox.current?.select(), 0);
    }
  };

  const over = lettersOver(platform, `${text[platform].trim()} ${tagsOf(facts.event)}`);
  const view = editing
    ? (
      <PictureEditor
        design={design} facts={facts} platform={platform} selected={selected} onSelect={setSelected}
        onChange={(target, moved, group) => setDesign(changeLayer(design, target, moved), group)}
        onRemove={(id) => { setDesign(removeLayer(design, id)); setSelected(null); }}
      />
    )
    : moving
      ? <MovingPost design={design} facts={facts} platform={platform} onVideo={setVideo} />
      : <ScaledPicture design={design} facts={facts} platform={platform} />;

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-x-12">
      <div className="contents lg:sticky lg:top-4 lg:flex lg:flex-col lg:gap-4 lg:self-start">
        {/* On a laptop only as wide as still leaves room for the button under it. */}
        <div id="post-view" className="order-2 min-w-0 scroll-mt-4 space-y-4 lg:mx-auto lg:w-full lg:max-w-(--fits)" style={{ "--fits": `max(16rem, calc((100svh - 31rem) * ${(shape.width / shape.height).toFixed(3)}))` } as CSSProperties}>
          <PostFrame platform={platform} name={facts.holder.fullNameEn || "You"} caption={caption} voice={voice} language={about.languageCode} link={platform === "instagram" ? null : link.replace(/^https?:\/\//, "")}>
            {view}
          </PostFrame>
        </div>
        <ActionBar className="md:order-3">
          <p role="status" className={message ? "text-lg leading-snug" : "sr-only"}>{message}</p>
          {canSend
            ? <button type="button" onClick={() => void share()} disabled={!chosen} className={`${PRIMARY} w-full text-xl!`}>{chosen ? "Share it" : waiting}</button>
            : <button type="button" onClick={() => void open()} disabled={!chosen} className={`${PRIMARY} w-full text-xl!`}>{chosen || (failed && !moving) ? `Post on ${shape.name}` : waiting}</button>}
        </ActionBar>
      </div>

      <div className="contents lg:block lg:space-y-6">
        <div className="order-1 space-y-4">
          <Heading>{ANGLE_NAME[angle]}</Heading>
          {onVoice && <Chips legend="Written in" name="post-voice" options={[{ id: "english", label: "English" }, { id: "native", label: LANGUAGE_BY_CODE[about.languageCode].nativeName }]} value={voice === "native" ? "native" : "english"} onChange={onVoice} />}
          <Chips legend="Post it on" name="post-platform" options={enabledPlatforms.map((id) => ({ id, label: PLATFORM[id].name }))} value={platform} onChange={(id) => { onPlatform(id); setMessage(""); }} />
          {!editing && <Chips legend="Make it a" name="post-kind" options={[{ id: "picture", label: "Picture" }, { id: "video", label: "Video" }]} value={moving ? "video" : "picture"} onChange={(id) => { setKind(id); setVideo(undefined); setMessage(""); }} />}
          {kind === "video" && video === null && <Notice>This browser can’t make the video. Your picture still works.</Notice>}
        </div>

        <section aria-label="Post it" className="order-3 space-y-3">
          <div className="flex flex-wrap gap-3">
            {canSend && <button type="button" onClick={() => void open()} disabled={!chosen} className={SECONDARY}>Post on {shape.name}</button>}
            <button type="button" onClick={() => chosen && saveFile(chosen)} disabled={!chosen} className={SECONDARY}>Save {thing}</button>
            <button type="button" onClick={() => void copyOnly()} className={SECONDARY}>Copy caption</button>
            <button type="button" onClick={() => setPreviewing(true)} className={SECONDARY}>Preview</button>
          </div>
          {/* Both videos sit under the one Video choice, so there is a single place to look. */}
          {kind === "video" && (
            <TalkingPost
              holder={facts.holder} pictureKey={pictureKey} ready={Boolean(file)} nameParts={[facts.event.name || "my", shape.name]} shareText={postText(platform, caption, link)}
              takeCanvas={async () => (await takePicture(copyOfPicture.current!, shape.width)).canvas}
            />
          )}
          {failed && <Notice>The picture could not be made. Change something and it will try again.</Notice>}
          {previewing && (
            <PostPreview platform={platform} name={facts.holder.fullNameEn || "You"} caption={caption} voice={voice} language={about.languageCode} link={platform === "instagram" ? null : link.replace(/^https?:\/\//, "")} onClose={() => setPreviewing(false)}>
              {moving && video instanceof File ? <Clip file={video} /> : <ScaledPicture design={design} facts={facts} platform={platform} />}
            </PostPreview>
          )}
        </section>

        <section aria-labelledby="change-heading" className="order-4 space-y-4 rounded-2xl border-[3px] border-ink bg-signal p-5 sm:p-6">
          <h2 id="change-heading" className="font-display text-3xl leading-tight">Want to change it? Say it.</h2>
          <form className="flex items-center gap-3" onSubmit={(submit) => { submit.preventDefault(); if (wish.trim() && !busy) void ask(wish.trim()); }}>
            <Mic small language={about.languageCode} label="Say what to change" busy={Boolean(busy)} onRecorded={(audio) => void ask(audio)} onProblem={setProblem} />
            <input aria-label="Or type what to change" placeholder="or type it" maxLength={500} value={wish} onChange={(typed) => setWish(typed.target.value)} className={`min-w-0 flex-1 rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 font-native text-lg ${FOCUS}`} />
            <button type="submit" disabled={Boolean(busy) || !wish.trim()} className={PRIMARY}>Go</button>
          </form>
          <div className="flex flex-wrap gap-2.5">
            {IDEAS.map((idea) => <button key={idea} type="button" disabled={Boolean(busy)} onClick={() => void ask(idea)} className={`rounded-lg border-2 border-ink bg-white px-3 py-1 text-lg font-medium hover:bg-cream disabled:opacity-60 ${FOCUS}`}>{idea}</button>)}
            {hasBadge && design.template !== "badge" && <button type="button" onClick={() => setDesign(switchTemplate(design, "badge"))} className={`rounded-lg border-2 border-ink bg-rani px-3 py-1 text-lg font-semibold hover:bg-cream ${FOCUS}`}>Put my badge on it</button>}
            <button type="button" onClick={() => chooser.current?.click()} className={`rounded-lg border-2 border-ink px-3 py-1 text-lg font-medium ${wantsPhoto ? "bg-ink text-white" : "bg-white hover:bg-cream"} ${FOCUS}`}>{design.photo ? "Change my photo" : "Add my photo"}</button>
            <input ref={chooser} type="file" accept="image/*" aria-label="Your photo" className="hidden" onChange={(picked) => { void addPhoto(picked.target.files?.[0]); picked.target.value = ""; }} />
          </div>
          <p role="status" className={busy || told || wantsPhoto ? "text-lg font-semibold leading-snug" : "sr-only"}>{busy ?? (wantsPhoto ? "Pick your photo with the dark button." : told)}</p>
          {problem && <Notice>{problem}</Notice>}
          {canUndo && !busy && <button type="button" onClick={() => { setTold(""); onUndo(); }} className={LINK}>Undo the last change</button>}
        </section>

        <section className="order-5">
          <button type="button" aria-expanded={editing} onClick={() => { setEditing(!editing); setSelected(null); setKind("picture"); }} className={SECONDARY}>{editing ? "Close the editor" : "Edit it myself"}</button>
          {editing && (
            <div className="mt-6 space-y-8">
              <div>
                <label htmlFor="post-caption" className="text-lg font-semibold">Caption for {shape.name}</label>
                <textarea
                  ref={captionBox} id="post-caption" rows={7} maxLength={4000} value={text[platform]} lang={voice === "native" ? htmlLang(about.languageCode) : undefined}
                  onChange={(typed) => { const words = typed.target.value; onMade((now) => ({ ...now, text: { ...now.text, [platform]: words } }), `caption-${platform}`); }}
                  className={`mt-1.5 block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 font-native text-lg ${FOCUS}`}
                />
                {over > 0 && <p role="alert" className="mt-1 text-lg font-semibold text-geru">{over} {over === 1 ? "letter" : "letters"} too long for {shape.name}.</p>}
              </div>
              <DesignTools
                design={design} facts={facts} platform={platform} layer={layer} canUndo={canUndo} hasBadge={hasBadge}
                onDesign={(next, group) => setDesign(next, group ?? null)}
                onLayer={(target: Layer, moved: LayerChange, group?: string) => setDesign(changeLayer(design, target, moved), group ?? null)}
                onRemove={(id) => { setDesign(removeLayer(design, id)); setSelected(null); }}
                onAdd={(words, sticker) => {
                  const id = `added-${1 + Math.max(0, ...design.added.map((one) => Number(one.id.slice(6))))}`;
                  setDesign(addLayer(design, id, words, sticker));
                  setSelected(id);
                }}
                onUndo={onUndo}
                onReset={() => { setDesign(newDesign(FIRST_LOOK[angle])); setSelected(null); }}
              />
            </div>
          )}
        </section>
      </div>

      {/* The copy that gets saved, at its real size and without the editor's outline. */}
      <div aria-hidden="true" inert className="pointer-events-none fixed left-[-9999px] top-0">
        <Picture ref={copyOfPicture} design={design} facts={facts} platform={platform} />
      </div>
    </div>
  );
}
