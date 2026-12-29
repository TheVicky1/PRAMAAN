import { fillBox } from "@/components/post/ReelCards";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/components/post/design";
import { FRAMES_PER_SECOND, POSTERS, WALL_LOOKS, moment, posterTemplates, secondsFor } from "@/components/post/motion";

const timesFor = (cards: number) => Array.from({ length: Math.round(secondsFor(cards) * FRAMES_PER_SECOND) + 1 }, (_, frame) => frame / FRAMES_PER_SECOND);

describe.each([1, 2, 3])("the moving post with %i cards", (cards) => {
  const times = timesFor(cards);
  const front = (time: number) => moment(time, cards).shown.at(-1);

  it("is long enough to read and short enough to watch", () => {
    expect(secondsFor(cards)).toBeGreaterThan(7);
    expect(secondsFor(cards)).toBeLessThan(13);
  });

  it("starts on the person's own post, filling the picture, so the cover is a complete poster", () => {
    expect(moment(0, cards).shown).toEqual([expect.objectContaining({ kind: "poster", index: 0, x: 0.5, y: 0.5, width: 1, turn: 0 })]);
    expect(front(0)!.tilt).toBeCloseTo(0);
  });

  it("pulls back to a wall of posters", () => {
    expect(moment(2.5, cards).shown).toHaveLength(1);
    expect(moment(3.8, cards).shown.length).toBeGreaterThanOrEqual(9);
  });

  it("shows every card in order, and only pictures that exist", () => {
    const seen: number[] = [];
    for (const time of times) for (const { kind, index } of moment(time, cards).shown) {
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan({ poster: POSTERS, wall: WALL_LOOKS, card: cards }[kind]);
      if (kind === "card" && seen.at(-1) !== index) seen.push(index);
    }
    expect(seen).toEqual(Array.from({ length: cards }, (_, at) => at));
  });

  it("ends on the name alone, for more than a second", () => {
    const end = secondsFor(cards);
    for (const time of [end - 1, end, end + 5]) expect(moment(time, cards)).toEqual({ shown: [], title: [1, 1] });
  });

  it("changes the big picture no more than three times in any second", () => {
    const changes = times.filter((time, at) => at > 0 && `${front(time)?.kind}${front(time)?.index}` !== `${front(times[at - 1])?.kind}${front(times[at - 1])?.index}`);
    for (const start of times) expect(changes.filter((time) => time >= start && time < start + 1).length).toBeLessThanOrEqual(3);
  });

  it("never jumps from one frame to the next", () => {
    for (let at = 1; at < times.length; at += 1) {
      const [before, now] = [front(times[at - 1]), front(times[at])];
      if (before && now) expect(Math.abs(now.width - before.width), `at ${times[at]}`).toBeLessThan(0.2);
    }
  });
});

describe("the posters", () => {
  const all = TEMPLATES.map(({ id }) => id);

  it.each(all)("starts with the person's own design (%s) and has six different ones", (own) => {
    expect(posterTemplates(own)[0]).toBe(own);
    expect(new Set(posterTemplates(own)).size).toBe(POSTERS);
  });

  it.each(all.filter((id) => id !== "badge"))("never adds a badge that the person did not choose (%s)", (own) => {
    expect(posterTemplates(own)).not.toContain("badge");
  });
});

describe("fillBox", () => {
  it("keeps short words at the largest size", () => {
    expect(fillBox("Fixed live", 128, 840, 460)).toBe(128);
  });

  it.each([
    "We rebuilt the whole registration system overnight because nobody had tested it",
    "எங்கள் குழு ஒரே இரவில் முழு பதிவு அமைப்பையும் மீண்டும் உருவாக்கியது",
  ])("keeps long words big enough to read, and inside the box: %s", (text) => {
    const size = fillBox(text, 128, 840, 460);
    expect(size).toBeGreaterThan(44);
    expect(size).toBeLessThanOrEqual(128);
  });
});
