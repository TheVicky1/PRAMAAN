import { existsSync } from "node:fs";

if (existsSync(".env.local") && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(".env.local");
}

const baseUrl = (
  process.argv[2] ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3000"
).replace(/\/+$/, "");

async function verifyEndpoint(path: string): Promise<void> {
  const url = `${baseUrl}${path}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`GET ${url} returned HTTP ${res.status}`);
  }
  const body = await res.json();
  console.log(`OK | GET ${url} (${res.status}) ->`, JSON.stringify(body));
}

async function main(): Promise<void> {
  await verifyEndpoint("/api/health");
  await verifyEndpoint("/api/mcp");
}

main().catch((err) => {
  console.error("Production verification failed:", err);
  process.exit(1);
});
