import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/app" }));
vi.mock("next/navigation", () => ({ usePathname: () => at.path, useSearchParams: () => new URLSearchParams() }));

import { AppShell } from "@/components/app/AppShell";
import { backFrom } from "@/components/app/back";

const page = (path: string, props = {}) => {
  at.path = path;
  return renderToStaticMarkup(createElement(AppShell, props as ComponentProps<typeof AppShell>, "Hello"));
};

describe("the way back", () => {
  it.each([
    ["/app", "/"],
    ["/app/organiser", "/app"],
    ["/app/organiser/events/1", "/app/organiser"],
    ["/app/participant", "/app"],
    ["/app/participant/post/1", "/app/participant"],
    ["/event/1", "/app"],
    ["/verify/1", "/"],
    ["/agnipariksha", "/app"],
    ["/agnipariksha/submit", "/agnipariksha"],
    ["/yatra", "/app"],
    ["/nothing-here", "/app"],
  ])("goes from %s to %s, and says so", (from, to) => {
    const { href, label } = backFrom(from);
    expect(href).toBe(to);
    expect(page(from)).toMatch(new RegExp(`href="${to}"[^>]*>.*Back to </span>${label}<`));
  });

  it("is left to the page itself where it has steps", () => {
    expect(page("/app/organiser/events/new")).not.toContain("Back to ");
  });

  it("is left out where a page has its own steps, and on private links", () => {
    expect(page("/participate/1", { back: false })).not.toContain("Back to ");
    expect(page("/agnipariksha/judge", { menu: false })).not.toContain("Back to ");
  });
});

describe("the menu on a phone", () => {
  it("has five places and marks the one that is open", () => {
    const menu = page("/app/organiser/events/1").match(/<nav aria-label="Menu".*?<\/nav>/)?.[0] ?? "";
    expect([...menu.matchAll(/href="([^"]+)"/g)].map(([, href]) => href)).toEqual(["/app", "/participate/demo", "/post", "/app/participant", "/app/organiser"]);
    expect(menu.match(/aria-current="page"/g)).toHaveLength(1);
    expect(menu).toMatch(/href="\/app\/organiser"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/app\/organiser"/);
  });

  it("is hidden on private links and while a badge is being made", () => {
    expect(page("/agnipariksha/judge", { menu: false })).not.toContain('aria-label="Menu"');
    expect(page("/participate/1", { back: false })).not.toContain('aria-label="Menu"');
  });
});
