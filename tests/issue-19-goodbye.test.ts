import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followSpeaker } from "@/components/helpdesk/call";

/** 16-bit sound at 16,000 samples a second. */
const seconds = (n: number) => new Uint8Array(32_000 * n);

function setup() {
  const speaker = {
    output: (async () => undefined) as (audio: Uint8Array, sampleRate?: number) => Promise<void>,
    interrupt: () => undefined,
  };
  return { speaker, done: vi.fn(), ...followSpeaker(speaker) };
}

describe("followSpeaker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits until the whole goodbye has been heard, also when it arrives in pieces", async () => {
    const { speaker, done, finished } = setup();
    await speaker.output(seconds(1));
    void finished().then(done);
    await vi.advanceTimersByTimeAsync(950);
    await speaker.output(seconds(1));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toHaveBeenCalledOnce();
  });

  it("stops waiting when the person ends the call", async () => {
    const { speaker, done, finished, skip } = setup();
    await speaker.output(seconds(3));
    void finished().then(done);
    skip();
    await vi.advanceTimersByTimeAsync(50);
    expect(done).toHaveBeenCalledOnce();
  });

  it("does not wait when nothing is playing or the person spoke over it", async () => {
    const { speaker, finished } = setup();
    await finished();
    await speaker.output(seconds(3));
    speaker.interrupt();
    await finished();
  });

  it("never waits longer than eight seconds", async () => {
    const { speaker, done, finished } = setup();
    await speaker.output(seconds(60));
    void finished().then(done);
    await vi.advanceTimersByTimeAsync(8_100);
    expect(done).toHaveBeenCalledOnce();
  });
});
