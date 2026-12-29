import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const bunny = vi.hoisted(() => ({ video: new Set<string>(), audio: new Set<string>(), stuck: false, throws: false, small: false, breaks: false, noDownload: false, frozen: false, made: [] as { video: { codec: string; fullCodecString?: string }; frames: number }[], cancelled: 0, aacAdded: 0, sounds: 0, started: false }));

vi.mock("mediabunny", () => {
  class Source {
    frames = 0;
    constructor(_from: unknown, readonly config: { codec: string; fullCodecString?: string }) {}
    add() { bunny.started = true; this.frames += 1; return bunny.stuck || (bunny.frozen && this.config.fullCodecString) ? new Promise(() => {}) : Promise.resolve(); }
    close() {}
  }
  return {
    canEncodeVideo: async (codec: string, { fullCodecString, height }: { fullCodecString?: string; height: number }) => {
      if (bunny.small && codec === "avc" && height > 1280) return false;
      if (bunny.throws && fullCodecString) throw new TypeError("Type error");
      return bunny.video.has(codec);
    },
    canEncodeAudio: async (codec: string) => bunny.audio.has(codec),
    Quality: class {},
    Mp4OutputFormat: class {},
    WebMOutputFormat: class {},
    BufferTarget: class { buffer: ArrayBuffer | null = null; },
    CanvasSource: Source,
    AudioBufferSource: class extends Source { constructor(config: { codec: string }) { super(null, config); } add() { return Promise.resolve(); } },
    Output: class {
      source!: Source;
      constructor(readonly options: { target: { buffer: ArrayBuffer | null } }) {}
      addVideoTrack(source: Source) { this.source = source; }
      addAudioTrack() { bunny.sounds += 1; }
      async start() {}
      async finalize() { if (bunny.breaks && this.source.config.codec === "avc") throw new Error("encoder stopped"); bunny.made.push({ video: this.source.config, frames: this.source.frames }); this.options.target.buffer = new ArrayBuffer(8); }
      async cancel() { bunny.cancelled += 1; }
    },
  };
});
vi.mock("@mediabunny/aac-encoder", () => ({ registerAacEncoder: () => { if (bunny.noDownload) throw new Error("offline"); bunny.aacAdded += 1; bunny.audio.add("aac"); } }));

import { makeMovingVideo, makeVideo, timing, videoSize } from "@/components/post/video";

const pen = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
const picture = { width: 1080, height: 1920 } as HTMLCanvasElement;
const VOICE = btoa("a sound");

beforeEach(() => {
  Object.assign(bunny, { video: new Set(["avc", "vp9"]), audio: new Set(["aac", "opus"]), stuck: false, throws: false, small: false, breaks: false, noDownload: false, frozen: false, made: [], cancelled: 0, aacAdded: 0, sounds: 0, started: false });
  vi.stubGlobal("VideoEncoder", class {});
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }) });
  vi.stubGlobal("OfflineAudioContext", class {
    destination = {};
    constructor(_channels: number, private length: number, private rate: number) {}
    async decodeAudioData() { return { duration: 2 }; }
    createBufferSource() { return { connect() {}, start() {} }; }
    async startRendering() { return { duration: this.length / this.rate }; }
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("makeVideo", () => {
  it("makes a six second MP4", async () => {
    const file = await makeVideo(picture, VOICE);
    expect([file?.name, file?.type]).toEqual(["talking-post.mp4", "video/mp4"]);
    expect(bunny.made).toEqual([{ video: expect.objectContaining({ codec: "avc", fullCodecString: "avc1.42e028" }), frames: 90 }]);
    expect(bunny.aacAdded).toBe(0);
  });

  it("brings its own AAC encoder when the browser has none, instead of giving up on MP4", async () => {
    bunny.audio.delete("aac");
    expect((await makeVideo(picture, VOICE))?.type).toBe("video/mp4");
    expect(bunny.aacAdded).toBe(1);
  });

  it("makes a smaller MP4 before it settles for a WebM", async () => {
    bunny.small = true;
    expect((await makeVideo(picture, VOICE))?.type).toBe("video/mp4");
    expect(pen.drawImage).toHaveBeenLastCalledWith(picture, 0, 0, 720, 1280);
  });

  it.each([["fails half way", "breaks"], ["can't get the AAC encoder", "noDownload"]] as const)("falls back to a WebM when MP4 %s", async (_what, problem) => {
    bunny.audio.delete("aac");
    bunny[problem] = true;
    expect((await makeVideo(picture, VOICE))?.type).toBe("video/webm");
  });

  it("tries another kind of H.264 when the browser throws on the first", async () => {
    bunny.throws = true;
    expect((await makeVideo(picture, VOICE))?.type).toBe("video/mp4");
    expect(bunny.made[0].video.fullCodecString).toBeUndefined();
  });

  it("makes a WebM only when MP4 isn't possible", async () => {
    bunny.video.delete("avc");
    const file = await makeVideo(picture, VOICE);
    expect([file?.name, file?.type]).toEqual(["talking-post.webm", "video/webm"]);
  });

  it.each([
    ["has no video encoder", () => vi.stubGlobal("VideoEncoder", undefined)],
    ["has no sound tools", () => vi.stubGlobal("OfflineAudioContext", undefined)],
    ["can't make any kind of video", () => bunny.video.clear()],
  ])("gives null when the browser %s", async (_what, breakIt) => {
    breakIt();
    expect(await makeVideo(picture, VOICE)).toBeNull();
  });

  it("gives null for a sound it can't read", async () => {
    expect(await makeVideo(picture, "%%%")).toBeNull();
  });

  it("moves on when one way freezes, long before it gives up", async () => {
    bunny.frozen = true;
    expect((await makeVideo(picture, VOICE, 5_000, 50))?.type).toBe("video/mp4");
    expect(bunny.made.map(({ video }) => video.fullCodecString)).toEqual([undefined]);
    expect(bunny.cancelled).toBe(1);
  });

  it("gives up on a browser that never finishes", async () => {
    bunny.stuck = true;
    expect(await makeVideo(picture, VOICE, 500)).toBeNull();
    expect(bunny.started).toBe(true);
    expect(bunny.cancelled).toBe(1);
  });
});

describe("makeMovingVideo", () => {
  const size = { width: 1080, height: 1920 };

  it("makes an MP4 at 30 frames a second, drawn one by one, with no sound", async () => {
    const times: number[] = [];
    const file = await makeMovingVideo(size, 3.2, (_pen, time) => { times.push(time); });
    expect([file?.name, file?.type]).toEqual(["moving-post.mp4", "video/mp4"]);
    expect(bunny.made).toEqual([{ video: expect.objectContaining({ codec: "avc" }), frames: 96 }]);
    expect(times).toHaveLength(96);
    expect([times[0], times[30]]).toEqual([0, 1]);
    expect(bunny.sounds).toBe(0);
  });

  it("needs no sound tools and no AAC", async () => {
    vi.stubGlobal("OfflineAudioContext", undefined);
    bunny.audio.clear();
    bunny.noDownload = true;
    expect((await makeMovingVideo(size, 3.2, () => {}))?.type).toBe("video/mp4");
  });

  it("draws at the smaller size when the phone can only make a smaller video", async () => {
    bunny.small = true;
    const sizes = new Set<string>();
    await makeMovingVideo(size, 3.2, (_pen, _time, { width, height }) => { sizes.add(`${width}x${height}`); });
    expect([...sizes]).toEqual(["720x1280"]);
  });

  it("falls back to a WebM, and gives null when nothing works", async () => {
    bunny.video.delete("avc");
    expect((await makeMovingVideo(size, 3.2, () => {}))?.name).toBe("moving-post.webm");
    bunny.video.clear();
    expect(await makeMovingVideo(size, 3.2, () => {})).toBeNull();
    vi.stubGlobal("VideoEncoder", undefined);
    expect(await makeMovingVideo(size, 3.2, () => {})).toBeNull();
  });

  it("gives null when the drawing breaks, and when the browser never finishes", async () => {
    expect(await makeMovingVideo(size, 3.2, () => { throw new Error("no poster"); })).toBeNull();
    bunny.stuck = true;
    expect(await makeMovingVideo(size, 3.2, () => {}, { giveUpAfterMs: 300 })).toBeNull();
    expect(bunny.cancelled).toBeGreaterThanOrEqual(1);
  });

  describe("with music", () => {
    const music = () => Promise.resolve({ duration: 3.2 } as AudioBuffer);

    it("puts the music in", async () => {
      expect((await makeMovingVideo(size, 3.2, () => {}, { music: music() }))?.type).toBe("video/mp4");
      expect(bunny.sounds).toBe(1);
    });

    it("still makes an MP4 without music when there is no AAC, instead of a WebM", async () => {
      bunny.audio.clear();
      bunny.noDownload = true;
      expect((await makeMovingVideo(size, 3.2, () => {}, { music: music() }))?.type).toBe("video/mp4");
      expect(bunny.sounds).toBe(0);
    });

    it("is silent when the music could not be made", async () => {
      expect((await makeMovingVideo(size, 3.2, () => {}, { music: Promise.reject(new Error("no sound")) }))?.type).toBe("video/mp4");
      expect(bunny.sounds).toBe(0);
    });
  });

  it("stops at once when the person has moved on", async () => {
    bunny.stuck = true;
    const left = new AbortController();
    const made = makeMovingVideo(size, 3.2, () => {}, { unwanted: left.signal });
    await vi.waitFor(() => expect(bunny.started).toBe(true));
    left.abort();
    expect(await made).toBeNull();
    expect(bunny.cancelled).toBe(1);
    expect(await makeMovingVideo(size, 3.2, () => {}, { unwanted: left.signal })).toBeNull();
  });

  it("tells how far it is", async () => {
    const parts: number[] = [];
    await makeMovingVideo(size, 1, () => {}, { onProgress: (part) => parts.push(part) });
    expect(parts).toHaveLength(30);
    expect(parts.at(-1)).toBe(1);
  });
});

describe("the shape of the video", () => {
  it("lasts at least six seconds and never cuts a long name", () => {
    expect(timing(2).seconds).toBe(6);
    const long = timing(9);
    expect(long.seconds).toBeGreaterThan(long.voiceAt + 9);
  });

  it.each([
    [1080, 1920, 1080, 1920],
    [1080, 1350, 1080, 1350],
    [2160, 3840, 1080, 1920],
    [1001, 1251, 1002, 1252],
  ])("turns %i x %i into %i x %i", (width, height, w, h) => {
    expect(videoSize(width, height)).toEqual({ width: w, height: h });
  });
});
