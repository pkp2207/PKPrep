// Content-Security-Policy builder. Pure (no `server-only`, no Node APIs) so it
// runs in the proxy and can be unit-tested. Used by `proxy.ts`.

export interface CspOptions {
  nonce: string;
  isDev: boolean;
}

export const CSP_HEADER = "Content-Security-Policy";
export const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only";

/** Enforce only when explicitly switched on; the default is report-only. */
export function isCspEnforced(value: string | undefined): boolean {
  return value === "true";
}

export function cspHeaderName(enforce: boolean): string {
  return enforce ? CSP_HEADER : CSP_REPORT_ONLY_HEADER;
}

/** 128-bit random nonce, base64. Fresh per request. Web Crypto only. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// Firebase Auth (email + password) REST endpoints. identitytoolkit and
// securetoken are referenced by @firebase/auth. www.googleapis.com and
// firebaseinstallations are not referenced by the auth code; kept as a
// conservative allowance.
const FIREBASE_CONNECT = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
  "https://www.googleapis.com",
  "https://firebaseinstallations.googleapis.com",
];

// Vapi REST + Daily (WebRTC signalling over HTTPS/WSS). `api.vapi.ai` comes
// from @vapi-ai/web; the *.daily.co wildcards cover Daily's room/signalling
// hosts, which are chosen at runtime. o77906.ingest.sentry.io is the Sentry
// DSN hard-coded in @daily-co/daily-js (error reporting; harmless if blocked).
const VOICE_CONNECT = [
  "https://api.vapi.ai",
  "wss://api.vapi.ai",
  "https://*.vapi.ai",
  "https://*.daily.co",
  "wss://*.daily.co",
  "https://o77906.ingest.sentry.io",
];

/**
 * Build the policy string for one request.
 *
 * script-src: nonce + 'strict-dynamic'. Next stamps the nonce on its own
 * scripts; scripts those load (Daily's call machine from c.daily.co, Google's
 * gapi on Safari/mobile) are trusted through strict-dynamic. 'self' and the
 * https hosts are fallbacks for browsers without strict-dynamic and are
 * ignored by browsers that support it.
 *
 * style-src keeps 'unsafe-inline': style *attributes* (React `style` props,
 * Radix/sonner positioning) and runtime-injected <style> tags (sonner) cannot
 * carry a nonce. Tailwind itself ships as a same-origin stylesheet. Scripts
 * are the high-value target, so the trade-off is accepted.
 */
export function buildCsp({ nonce, isDev }: CspOptions): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "https://c.daily.co",
    "https://apis.google.com",
  ];
  // React uses eval in development for debugging aids; never in production.
  if (isDev) scriptSrc.push("'unsafe-eval'");

  const connectSrc = ["'self'", ...FIREBASE_CONNECT, ...VOICE_CONNECT];
  // Next's HMR websocket.
  if (isDev) connectSrc.push("ws:", "wss:");

  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSrc],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    // Tech icons are <img> from jsDelivr (devicon); next/image uses /_next/image.
    ["img-src", ["'self'", "blob:", "data:", "https://cdn.jsdelivr.net"]],
    ["font-src", ["'self'"]],
    ["connect-src", connectSrc],
    ["media-src", ["'self'", "blob:", "mediastream:"]],
    // Daily may embed an iframe; Firebase Auth's proactive init (Safari and
    // mobile) loads https://<authDomain>/__/auth/iframe and gapi.
    [
      "frame-src",
      ["https://*.daily.co", "https://*.firebaseapp.com", "https://apis.google.com"],
    ],
    // Daily audio worklets / workers.
    ["worker-src", ["'self'", "blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];

  const parts = directives.map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
