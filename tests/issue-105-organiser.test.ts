import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

import { EventStudio } from "@/components/organiser/EventStudio";
import { EventTabs } from "@/components/organiser/EventTabs";
import { CardRow } from "@/components/organiser/ReviewQueue";
import type { QueueId } from "@/components/organiser/review-model";
import type { CardRecord } from "@/types/pramaan";

describe("the event page", () => {
  const open = (waiting: number) => renderToStaticMarkup(h(EventTabs, { eventId: "e", fields: [], waiting, share: "the link" }));
  const chosen = (html: string) => html.match(/<button id="event-tab-(\w+)"[^>]*aria-selected="true"/)?.[1];

  it("opens on the review when badges wait, and says how many", () => {
    expect(chosen(open(3))).toBe("review");
    expect(open(3)).toContain('3<span class="sr-only"> waiting</span>');
  });

  it("opens on the link when nothing waits", () => {
    expect(chosen(open(0))).toBe("share");
    expect(open(0)).not.toContain(" waiting</span>");
  });
});

describe("a new event", () => {
  const page = renderToStaticMarkup(h(EventStudio, { issuerName: "Sangam Club" }));

  it("shows one step, and keeps the others on the page so nothing typed is lost", () => {
    expect([...page.matchAll(/data-step="(\d)"( hidden="")?/g)].map(([, step, hidden]) => `${step}${hidden ? " hidden" : ""}`)).toEqual(["0", "1 hidden", "2 hidden"]);
  });

  it("still asks for everything it asked for before", () => {
    for (const id of ["event-name", "host-name", "language", "prompt", "custom-detail", "logo-url", "hashtag", "handles"]) expect(page).toContain(`id="${id}"`);
  });

  it("keeps the badge editor and the partner logos", () => {
    for (const part of ["+ Add text", "Add partner logo", 'data-badge-item="title"']) expect(page).toContain(part);
  });

  it("offers Create only on the last step", () => {
    expect(page).toContain("Next: Design");
    expect(page).not.toContain("Create event");
  });
});

describe("a badge in the review", () => {
  const card = { id: "c", eventId: "e", status: "pending", languageCode: "hi-IN", fullNameEn: "Kavya", fullNameNative: "काव्या", fields: {}, prismConfidence: null, flagReasons: [] } as unknown as CardRecord;
  const buttons = (queue: QueueId) => renderToStaticMarkup(h(CardRow, { card, queue, busy: false, onAct: () => {} })).match(/<button.*?<\/button>/g)!;

  it.each(["flagged", "pending", "valid", "revoked"] as const)("keeps Approve and Revoke in their own places in %s", (queue) => {
    for (const button of buttons(queue)) expect(button).toContain(button.includes("Approve") ? "col-start-1" : "col-start-2");
  });
});
