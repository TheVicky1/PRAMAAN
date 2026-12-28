import { describe, expect, it, vi } from "vitest";
import { TEMPLATES } from "@/components/post/design";
import { FRAMES_PER_SECOND, SECONDS, drawFrame, moment, posterTemplates, wallColour } from "@/components/post/motion";

const FRAMES = Math.round(SECONDS * FRAMES_PER_SECOND);
const times = Array.from({ length: FRAMES + 1 }, (_, frame) => frame / FRAMES_PER_SECOND);
/** The card on top is the one people look at. */
const front = (time: number) => moment(time).cards.at(-1)!;

describe("the length of the moving post", () => {
  it("is just over three seconds, because shorter videos can be refused", () => {
    expect(SECONDS).toBeGreaterThan(3);
    expect(SECONDS).toBeLessThanOrEqual(3.5);
    expect(FRAMES_PER_SECOND).toBe(30);
  });
});

describe("the scene", () => {
  it("starts on the person's own post, filling the picture, so the cover is a complete poster", () => {
    expect(moment(0).cards).toEqual([{ poster: 0, x: 0.5, y: 0.5, width: 1, turn: 0, tilt: 0 }]);
  });

  it("shows two more designs in the first second", () => {
    const seen = new Set(times.filter((time) => time <= 1).map((time) => front(time).poster));
    expect([...seen]).toEqual([0, 1, 2]);
  });

  it("pulls back to a wall of posters", () => {
    expect(moment(0.9).cards).toHaveLength(1);
    const wall = moment(1.7).cards;
    expect(wall.length).toBeGreaterThanOrEqual(9);
    expect(new Set(wall.map(({ poster }) => poster)).size).toBeGreaterThanOrEqual(3);
    // No card lies fully over another.
    const places = wall.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`);
    expect(new Set(places).size).toBe(wall.length);
  });

  it("ends on one large card that holds still for a second", () => {
    const end = moment(SECONDS);
    expect(end.cards).toEqual([{ poster: 3, x: 0.5, y: 0.5, width: expect.any(Number), turn: 0, tilt: 0 }]);
    expect(end.cards[0].width).toBeGreaterThan(0.8);
    expect(end.cards[0].width).toBeLessThan(1);
    for (const time of [2.2, 2.6, 3]) expect(moment(time)).toEqual(end);
  });

  it("only uses the four posters, and stays the same after the end", () => {
    for (const time of times) for (const { poster } of moment(time).cards) expect([0, 1, 2, 3]).toContain(poster);
    expect(moment(SECONDS + 5)).toEqual(moment(SECONDS));
    expect(moment(-1)).toEqual(moment(0));
  });

  it("never jumps: the front card grows or shrinks a little each frame", () => {
    for (let frame = 1; frame <= FRAMES; frame += 1) {
      const [before, now] = [front(times[frame - 1]), front(times[frame])];
      expect(Math.abs(now.width - before.width), `frame ${frame}`).toBeLessThan(0.09);
      expect(Math.abs(now.x - before.x) + Math.abs(now.y - before.y), `frame ${frame}`).toBeLessThan(0.05);
    }
  });

  it("changes the big picture no more than three times in any second", () => {
    const changes = times.filter((time, frame) => frame > 0 && front(time).poster !== front(times[frame - 1]).poster);
    expect(changes.length).toBe(3);
    for (const start of times) expect(changes.filter((time) => time >= start && time < start + 1).length).toBeLessThanOrEqual(3);
  });
});

describe("the posters", () => {
  const all = TEMPLATES.map(({ id }) => id);

  it.each(all)("starts with the person's own design (%s) and has four different ones", (own) => {
    const posters = posterTemplates(own);
    expect(posters[0]).toBe(own);
    expect(new Set(posters).size).toBe(4);
  });

  it.each(all.filter((id) => id !== "badge"))("never adds a badge that the person did not choose (%s)", (own) => {
    expect(posterTemplates(own)).not.toContain("badge");
  });

  it("ends on the big name", () => {
    expect(posterTemplates("story")[3]).toBe("name");
    expect(posterTemplates("name")[3]).toBe("poster");
  });
});

describe("drawing a moment", () => {
  const pen = () => {
    const calls: unknown[][] = [];
    const record = (name: string) => (...given: unknown[]) => { calls.push([name, ...given]); };
    const made = { calls, canvas: { width: 1080, height: 1920 }, globalAlpha: 1, fillStyle: "", shadowColor: "", shadowBlur: 0, shadowOffsetY: 0, imageSmoothingQuality: "low" } as Record<string, unknown> & { calls: unknown[][] };
    for (const name of ["save", "restore", "translate", "rotate", "beginPath", "moveTo", "lineTo", "arcTo", "closePath", "fill", "clip", "fillRect", "drawImage", "clearRect"]) made[name] = vi.fn(record(name));
    return made as unknown as CanvasRenderingContext2D & { calls: unknown[][] };
  };
  const posters = [0, 1, 2, 3].map((id) => ({ id, width: 1080, height: 1920 })) as unknown as HTMLCanvasElement[];
  const size = { width: 1080, height: 1920 };
  const colours = { wall: "#102030", weave: "#ffc72c" };

  it("draws the first frame as the plain poster, edge to edge", () => {
    const first = pen();
    drawFrame(first, size, posters, colours, 0);
    expect(first.calls.filter(([name]) => name === "drawImage")).toEqual([["drawImage", posters[0], 0, 0, 1080, 1920]]);
  });

  it("draws the last frame with the wall behind one card", () => {
    const last = pen();
    drawFrame(last, size, posters, colours, SECONDS);
    expect(last.calls.find(([name]) => name === "fillRect")).toEqual(["fillRect", 0, 0, 1080, 1920]);
    const drawn = last.calls.filter(([name]) => name === "drawImage");
    expect(drawn).toHaveLength(1);
    expect(drawn[0][1]).toBe(posters[3]);
  });

  it("draws the same at any size, so the preview matches the saved video", () => {
    const [big, small] = [pen(), pen()];
    drawFrame(big, size, posters, colours, 1.7);
    drawFrame(small, { width: 540, height: 960 }, posters, colours, 1.7);
    const places = (from: { calls: unknown[][] }, scale: number) => from.calls.filter(([name]) => name === "translate").map(([, x, y]) => [Math.round((x as number) * scale), Math.round((y as number) * scale)]);
    expect(places(small, 2)).toEqual(places(big, 1));
    expect(places(big, 1).length).toBeGreaterThanOrEqual(9);
  });

  it("makes the wall darker than the event's colour, and never a plain black", () => {
    expect(wallColour("#0b6f67")).toMatch(/^#[0-9a-f]{6}$/);
    expect(wallColour("#0b6f67")).not.toBe("#0b6f67");
    expect(wallColour("#000000")).not.toBe("#000000");
  });
});
