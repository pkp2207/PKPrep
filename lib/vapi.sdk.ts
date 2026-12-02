import Vapi from "@vapi-ai/web";

let client: Vapi | null = null;

export const isVapiConfigured = Boolean(process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN);

/**
 * Browser-only Vapi client, created on first use. Returns null when the public
 * token is missing so the UI can explain instead of crashing at import time.
 */
export function getVapi(): Vapi | null {
  const token = process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN;
  if (!token || typeof window === "undefined") return null;

  client ??= new Vapi(token);
  return client;
}
