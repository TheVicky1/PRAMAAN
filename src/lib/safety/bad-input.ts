import { NextResponse } from "next/server";

/** No control characters. Postgres refuses a NUL in text, and none of them belong in a name. */
export const NO_CONTROL = /^\P{Cc}*$/u;
/** The same, for text typed on several lines: new lines and tabs are allowed. */
export const NO_CONTROL_BUT_LINES = /^(?:\P{Cc}|[\n\r\t])*$/u;

/** Logs the kind of failure only. Database messages can hold what a person typed. */
export function serverError(route: string, error: unknown) {
  console.error(`[${route}] failed`, error instanceof Error ? error.name : "unknown");
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}
