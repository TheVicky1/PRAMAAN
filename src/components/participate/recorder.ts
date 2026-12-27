/** Sarvam refuses clips over 30 seconds. */
export const MAX_RECORDING_MS = 28_000;
export const AIM_SECONDS = 20;
const MIN_RECORDING_MS = 700;
/** A quiet room still measures above this. Only a muted or broken microphone stays below. */
const SILENCE_PEAK = 0.01;

const FORMATS = [
  { mimeType: "audio/webm;codecs=opus", extension: "webm" },
  { mimeType: "audio/webm", extension: "webm" },
  { mimeType: "audio/mp4", extension: "mp4" },
  { mimeType: "audio/ogg;codecs=opus", extension: "ogg" },
] as const;

/** WebM on Chrome and Android, MP4 on iPhones. */
export const pickFormat = (isSupported: (mimeType: string) => boolean) =>
  FORMATS.find(({ mimeType }) => isSupported(mimeType)) ?? null;

const MESSAGES = {
  unsupported: "This browser can't record sound here. Open the link in Chrome or Safari, or upload a letter instead.",
  denied: "The microphone is blocked. Allow it in your browser's settings for this site, then try again. You can also upload a letter.",
  "no-microphone": "No microphone was found. Connect one and try again, or upload a letter.",
  busy: "The microphone could not start. Another app or call may be using it. Close that and try again.",
  silent: "We couldn't hear anything. Check that the microphone isn't muted, then try again.",
  "too-short": "That was too short. Speak for a few seconds before you stop.",
} as const;

export type RecorderProblem = keyof typeof MESSAGES;

export class RecorderError extends Error {
  constructor(readonly reason: RecorderProblem) {
    super(MESSAGES[reason]);
    this.name = "RecorderError";
  }
}

export function microphoneProblem(error: unknown): RecorderError {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return new RecorderError("denied");
  if (name === "NotFoundError" || name === "OverconstrainedError") return new RecorderError("no-microphone");
  return new RecorderError("busy");
}

export interface Recording {
  /** Ends the recording and keeps it. */
  stop: () => void;
  /** Ends the recording and throws it away. `result` then never settles. */
  cancel: () => void;
  result: Promise<File>;
}

/** Loudness from 0 to 1, or null where the browser can't measure it. */
function meter(stream: MediaStream) {
  try {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    return {
      read: () => {
        if (context.state !== "running") return null;
        analyser.getByteTimeDomainData(samples);
        return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample - 128) / 128), 0);
      },
      close: () => void context.close().catch(() => undefined),
    };
  } catch {
    return { read: () => null, close: () => undefined };
  }
}

/** Asks for the microphone and starts at once. The microphone is let go however this ends. */
export async function startRecording(
  onProgress: (progress: { elapsedMs: number; level: number }) => void,
  signal: AbortSignal
): Promise<Recording> {
  const format =
    typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia
      ? null
      : pickFormat((mimeType) => MediaRecorder.isTypeSupported(mimeType));
  if (!format) throw new RecorderError("unsupported");

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    throw microphoneProblem(error);
  }
  const letGo = () => stream.getTracks().forEach((track) => track.stop());
  // The person may have left while the browser was asking.
  if (signal.aborted) {
    letGo();
    throw new RecorderError("busy");
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: format.mimeType, audioBitsPerSecond: 64_000 });
    recorder.start(1000);
  } catch {
    letGo();
    throw new RecorderError("busy");
  }

  const chunks: Blob[] = [];
  const startedAt = performance.now();
  const loudness = meter(stream);
  let loudest: number | null = null;
  let cancelled = false;
  let endedAt = 0;

  const stop = () => {
    if (recorder.state === "inactive") return;
    endedAt = performance.now();
    recorder.stop();
  };
  // Phones freeze timers when locked or when a call comes in, so what was said so far is kept.
  const onHidden = () => {
    if (document.hidden) stop();
  };

  const ticker = setInterval(() => {
    const level = loudness.read();
    if (level !== null) loudest = Math.max(loudest ?? 0, level);
    onProgress({ elapsedMs: performance.now() - startedAt, level: level ?? 0 });
  }, 100);
  const limit = setTimeout(stop, MAX_RECORDING_MS);
  document.addEventListener("visibilitychange", onHidden);
  stream.getTracks().forEach((track) => track.addEventListener("ended", stop));

  const result = new Promise<File>((resolve, reject) => {
    recorder.ondataavailable = ({ data }) => {
      if (data.size > 0) chunks.push(data);
    };
    recorder.onstop = () => {
      clearInterval(ticker);
      clearTimeout(limit);
      document.removeEventListener("visibilitychange", onHidden);
      loudness.close();
      letGo();
      if (cancelled) return;
      const length = (endedAt || performance.now()) - startedAt;
      if (length < MIN_RECORDING_MS || chunks.length === 0) return reject(new RecorderError("too-short"));
      if (loudest !== null && loudest < SILENCE_PEAK) return reject(new RecorderError("silent"));
      const type = format.mimeType.split(";")[0];
      resolve(new File(chunks, `recording.${format.extension}`, { type }));
    };
  });

  const cancel = () => {
    cancelled = true;
    stop();
  };
  signal.addEventListener("abort", cancel, { once: true });
  return { stop, cancel, result };
}
