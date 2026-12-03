import type { NextConfig } from "next";

// Content-Security-Policy is set per request (with a nonce) in proxy.ts, not
// here: a static header cannot carry a nonce.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The voice interview needs the microphone; nothing needs camera or location.
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Verification builds use NEXT_DIST_DIR=.next-build so they never overwrite a
  // running dev server's .next folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
