// Makes a video post on the person's own device. A talking post keeps the
// picture on the screen while the voice says their name. A moving post is
// drawn frame by frame, with music when the browser can add it. Nothing is uploaded.

import type { AudioEncodingConfig, OutputFormat, VideoEncodingConfig } from "mediabunny";

/** Shorter than this and WhatsApp Status is over before people look up. */
const MIN_SECONDS = 6;
const SILENCE_BEFORE = 0.7;
const SILENCE_AFTER = 1;
/** The picture does not move. This many still plays everywhere and keeps the file small. */
const FRAMES_PER_SECOND = 15;
/** A moving post needs more frames, and more bits so the movement stays sharp. */
const MOVING_FRAMES_PER_SECOND = 30;
const SAMPLE_RATE = 48_000;
/** WhatsApp Status is 1080 x 1920. Some phones can only encode a smaller one. */
const LONGEST_SIDES = [1920, 1280] as const;
/** Some browsers say they can make a video and then never finish. */
const GIVE_UP_AFTER_MS = 45_000;
/** A moving post has ten times as many different frames, and a slow phone needs longer. */
const MOVING_GIVE_UP_AFTER_MS = 150_000;
/** An encoder that does nothing for this long is stuck, and the next way gets its turn. */
const STUCK_AFTER_MS = 8_000;

type Bunny = typeof import("mediabunny");

interface Recipe {
  size: { width: number; height: number };
  format: OutputFormat;
  type: string;
  extension: string;
  video: VideoEncodingConfig;
  /** Null for a video with no sound. */
  audio: AudioEncodingConfig | null;
}

/** Draws one moment of the video. `size` is the size being encoded, which can be smaller than asked. */
export type DrawFrame = (pen: CanvasRenderingContext2D, time: number, size: { width: number; height: number }) => void;

/** What to make. The encoder below is the same for every kind of post. */
interface Film {
  width: number;
  height: number;
  frames: number;
  framesPerSecond: number;
  bitrate: number;
  sound: AudioBuffer | null;
  /** True when the video is still good without its sound. */
  soundIsExtra?: boolean;
  name: string;
  draw: DrawFrame;
  /** Hears how much is done, from 0 to 1. */
  onProgress?: (part: number) => void;
}

/**
 * How long the video is, and when the voice starts in it.
 * @param voiceSeconds length of the voice
 */
export function timing(voiceSeconds: number): { seconds: number; voiceAt: number } {
  return { seconds: Math.max(MIN_SECONDS, SILENCE_BEFORE + voiceSeconds + SILENCE_AFTER), voiceAt: SILENCE_BEFORE };
}

/** The size of the video. Encoders need even numbers. */
export function videoSize(width: number, height: number, longest: number = LONGEST_SIDES[0]): { width: number; height: number } {
  const scale = Math.min(1, longest / Math.max(width, height));
  const even = (side: number) => Math.max(2, Math.round((side * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** The voice with silence around it, in stereo, because some players skip mono. */
async function soundTrack(audioBase64: string): Promise<AudioBuffer> {
  const bytes = Uint8Array.from(atob(audioBase64), (letter) => letter.charCodeAt(0));
  // An offline context needs no tap from the person, and changes the sample rate by itself.
  const voice = await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(bytes.buffer);
  const { seconds, voiceAt } = timing(voice.duration);
  const mix = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const player = mix.createBufferSource();
  player.buffer = voice;
  player.connect(mix.destination);
  player.start(voiceAt);
  return mix.startRendering();
}

/** Asks the browser, and takes an error as a no. Safari throws for some settings. */
const can = (question: Promise<boolean>) => question.catch(() => false);

/** Every way this browser says it can make the video, best first. */
async function* recipes(bunny: Bunny, film: Film): AsyncGenerator<Recipe> {
  const { canEncodeAudio, canEncodeVideo, Mp4OutputFormat, Quality, WebMOutputFormat } = bunny;
  const quality = new Quality({ bitrate: film.bitrate });
  const sound = { numberOfChannels: 2, sampleRate: SAMPLE_RATE, quality: new Quality({ bitrate: 128_000 }) };
  const canShow = (codec: "avc" | "vp9" | "vp8", size: { width: number; height: number }, fullCodecString?: string) =>
    can(canEncodeVideo(codec, { ...size, frameRate: film.framesPerSecond, quality, fullCodecString }));

  // A silent video needs no sound encoder at all.
  let aac: boolean | undefined = film.sound ? undefined : true;
  // A smaller MP4 is better than a WebM, because WhatsApp may not play a WebM.
  for (const longest of LONGEST_SIDES) {
    const size = videoSize(film.width, film.height, longest);
    // Baseline first: iOS 26.2 was seen to freeze on the others (mediabunny issue 587).
    for (const fullCodecString of ["avc1.42e028", undefined]) {
      if (!(await canShow("avc", size, fullCodecString))) continue;
      aac ??= (await can(canEncodeAudio("aac", sound))) || (await can(addAac().then(() => canEncodeAudio("aac", sound))));
      if (!aac && !film.soundIsExtra) break;
      yield { size, format: new Mp4OutputFormat({ fastStart: "in-memory" }), type: "video/mp4", extension: "mp4", video: { codec: "avc", quality, keyFrameInterval: 1, fullCodecString }, audio: film.sound && aac ? { codec: "aac", quality: sound.quality } : null };
    }
  }
  const size = videoSize(film.width, film.height);
  for (const codec of ["vp9", "vp8"] as const) {
    if (!(await canShow(codec, size))) continue;
    const opus = Boolean(film.sound) && (await can(canEncodeAudio("opus", sound)));
    if (opus || !film.sound || film.soundIsExtra) {
      yield { size, format: new WebMOutputFormat(), type: "video/webm", extension: "webm", video: { codec, quality, keyFrameInterval: 1 }, audio: opus ? { codec: "opus", quality: sound.quality } : null };
    }
  }
}

/** Older iPhones and Linux have no AAC encoder, so theirs is downloaded. */
const addAac = () => import("@mediabunny/aac-encoder").then(({ registerAacEncoder }) => registerAacEncoder());

async function encode(bunny: Bunny, recipe: Recipe, film: Film, stopped: AbortSignal, stuckAfterMs: number): Promise<File | null> {
  const target = new bunny.BufferTarget();
  const output = new bunny.Output({ format: recipe.format, target });
  let over = false;
  let giveUp = () => {};
  const stuck = new Promise<null>((resolve) => { giveUp = () => resolve(null); });
  const cancel = () => {
    if (over) return;
    over = true;
    giveUp();
    void output.cancel().catch(() => undefined);
  };
  stopped.addEventListener("abort", cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** A slow phone is fine as long as it moves on. */
  const moving = () => {
    clearTimeout(timer);
    if (!over) timer = setTimeout(cancel, stuckAfterMs);
  };
  const work = async () => {
    moving();
    const canvas = document.createElement("canvas");
    canvas.width = recipe.size.width;
    canvas.height = recipe.size.height;
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("No canvas");
    const frames = new bunny.CanvasSource(canvas, recipe.video);
    const voice = recipe.audio && new bunny.AudioBufferSource(recipe.audio);
    output.addVideoTrack(frames, { frameRate: film.framesPerSecond });
    if (voice) output.addAudioTrack(voice);
    await output.start();
    const addFrames = async () => {
      for (let frame = 0; frame < film.frames && !over; frame += 1) {
        film.draw(pen, frame / film.framesPerSecond, recipe.size);
        await frames.add(frame / film.framesPerSecond, 1 / film.framesPerSecond);
        moving();
        film.onProgress?.((frame + 1) / film.frames);
      }
      frames.close();
    };
    const addSound = async () => {
      if (!voice || !film.sound) return;
      await voice.add(film.sound);
      voice.close();
    };
    await Promise.all([addFrames(), addSound()]);
    if (over) return null;
    moving();
    await output.finalize();
    return target.buffer ? new File([target.buffer], `${film.name}.${recipe.extension}`, { type: recipe.type }) : null;
  };
  try {
    return await Promise.race([work(), stuck]);
  } catch (error) {
    cancel();
    throw error;
  } finally {
    over = true;
    clearTimeout(timer);
    stopped.removeEventListener("abort", cancel);
  }
}

async function make(film: Film, stopped: AbortSignal, stuckAfterMs: number): Promise<File | null> {
  // Downloaded only when somebody asks for a video, and the sound is good.
  const bunny = await import("mediabunny");
  for await (const recipe of recipes(bunny, film)) {
    if (stopped.aborted) return null;
    // An encoder can say yes and still fail or freeze, so the next way gets a try.
    const file = await encode(bunny, recipe, film, stopped, stuckAfterMs).catch(() => null);
    if (file) return file;
  }
  return null;
}

/** Runs the work, and stops it with a null when it takes too long, breaks, or is not wanted any more. */
async function orGiveUp(work: (stopped: AbortSignal) => Promise<File | null>, giveUpAfterMs: number, unwanted?: AbortSignal): Promise<File | null> {
  if (unwanted?.aborted) return null;
  const stop = new AbortController();
  let end = () => {};
  const timer = setTimeout(() => end(), giveUpAfterMs);
  try {
    const late = new Promise<null>((resolve) => {
      end = () => { stop.abort(); resolve(null); };
    });
    unwanted?.addEventListener("abort", end, { once: true });
    return await Promise.race([work(stop.signal), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    unwanted?.removeEventListener("abort", end);
  }
}

/**
 * A short video of the picture with the voice in it. MP4 where the browser can
 * make one, else WebM. Null when it can't make either, so the page can keep
 * offering the picture.
 *
 * Browsers open their share sheet only soon after a tap, and this takes a few
 * seconds. So make the video first and share it with a second tap.
 *
 * @param audioBase64 the WAV from POST /api/post/voice
 */
export async function makeVideo(picture: HTMLCanvasElement, audioBase64: string, giveUpAfterMs = GIVE_UP_AFTER_MS, stuckAfterMs = STUCK_AFTER_MS): Promise<File | null> {
  if (typeof VideoEncoder === "undefined" || typeof OfflineAudioContext === "undefined") return null;
  return orGiveUp(async (stopped) => {
    const sound = await soundTrack(audioBase64);
    const draw: DrawFrame = (pen, time, { width, height }) => {
      // The picture does not move, so it is drawn once and the frame is repeated.
      if (time > 0) return;
      // A see-through picture would turn black in a video, so it gets a white back.
      pen.fillStyle = "#ffffff";
      pen.fillRect(0, 0, width, height);
      pen.drawImage(picture, 0, 0, width, height);
    };
    const frames = Math.ceil(sound.duration * FRAMES_PER_SECOND);
    return make({ width: picture.width, height: picture.height, frames, framesPerSecond: FRAMES_PER_SECOND, bitrate: 2_500_000, sound, name: "talking-post", draw }, stopped, stuckAfterMs);
  }, giveUpAfterMs);
}

/**
 * A video drawn frame by frame, at 30 frames a second. Null when the browser can't make one.
 * Music is an extra: without it, or when it can't be put in, the video is silent.
 */
export async function makeMovingVideo(size: { width: number; height: number }, seconds: number, draw: DrawFrame, { music, unwanted, onProgress, giveUpAfterMs = MOVING_GIVE_UP_AFTER_MS, stuckAfterMs = STUCK_AFTER_MS }: {
  music?: Promise<AudioBuffer | null>;
  /** Stops the work when the person has moved on. */
  unwanted?: AbortSignal;
  onProgress?: (part: number) => void;
  giveUpAfterMs?: number;
  stuckAfterMs?: number;
} = {}): Promise<File | null> {
  if (typeof VideoEncoder === "undefined") return null;
  const film: Film = { ...size, frames: Math.round(seconds * MOVING_FRAMES_PER_SECOND), framesPerSecond: MOVING_FRAMES_PER_SECOND, bitrate: 6_000_000, sound: null, name: "moving-post", draw, onProgress };
  return orGiveUp(async (stopped) => {
    const sound = (await music?.catch(() => null)) ?? null;
    const withMusic = sound && (await make({ ...film, sound, soundIsExtra: true }, stopped, stuckAfterMs));
    return withMusic || make(film, stopped, stuckAfterMs);
  }, giveUpAfterMs, unwanted);
}
