import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PostFrame } from "@/components/post/PostFrame";

describe("the whole post, before it is sent", () => {
  const LONG = `${"We built a bus timing app at the fest. ".repeat(12)}It was worth it.`;
  const frame = (whole: boolean) =>
    renderToStaticMarkup(PostFrame({ platform: "linkedin" as const, name: "Harshita", caption: LONG, voice: "english" as const, language: "hi-IN" as const, link: "example.org/post", whole, children: "picture" }));

  it("has the caption to its end and the link", () => {
    expect(frame(true)).toContain("It was worth it.");
    expect(frame(true)).toContain("example.org/post");
    expect(frame(true)).not.toContain("… more");
  });

  it("is still folded on the page, where the platform folds it", () => {
    expect(frame(false)).toContain("… more");
    expect(frame(false)).not.toContain("It was worth it.");
  });
});
