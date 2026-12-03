import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  buildCsp,
  cspHeaderName,
  generateNonce,
  isCspEnforced,
} from "@/lib/csp";

// Per-request nonce CSP (Next.js "Content Security Policy" guide). Next reads
// the nonce from the request's Content-Security-Policy(-Report-Only) header
// and stamps it on its own scripts, so the pages it applies to must render
// dynamically (they do: every page reads the session cookie).
//
// Default is report-only so a wrong policy cannot silently break Firebase
// sign-in or Vapi voice calls. Set CSP_ENFORCE=true once the browser console
// shows no violations on /sign-in, /, and a live interview.
export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
  });
  const headerName = cspHeaderName(isCspEnforced(process.env.CSP_ENFORCE));

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(headerName, csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(headerName, csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Skip API routes, Next's static/image endpoints, the favicon and
      // static files from /public; none of them render HTML.
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|gif|svg|webp|ico|woff2?|txt|xml|webmanifest)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
