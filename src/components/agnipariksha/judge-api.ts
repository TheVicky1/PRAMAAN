/** Calls our API with the private link. Throws an Error with a message for the user. */
export async function callJudge<T>(
  token: string,
  path: string,
  init: { json?: unknown; form?: FormData } = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/agnipariksha/${path}`, {
      method: "POST",
      headers: {
        "x-judge-token": token,
        ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.form ?? JSON.stringify(init.json),
    });
  } catch {
    throw new Error("No internet connection. Please try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(body?.error ?? "Something went wrong. Please try again.");
    throw Object.assign(error, { code: body?.code as string | undefined });
  }
  // The connection can drop after a good status but before the full reply.
  if (body === null) throw new Error("The reply did not arrive. Please try again.");
  return body as T;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
