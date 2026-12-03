import { describe, expect, it } from "vitest";

import {
  buildCsp,
  cspHeaderName,
  generateNonce,
  isCspEnforced,
} from "@/lib/csp";

function directive(csp: string, name: string): string[] {
  const found = csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d === name || d.startsWith(`${name} `));
  if (!found) throw new Error(`missing directive ${name}`);
  return found.split(/\s+/).slice(1);
}

describe("buildCsp", () => {
  const nonce = "dGVzdC1ub25jZQ==";
  const prod = buildCsp({ nonce, isDev: false });
  const dev = buildCsp({ nonce, isDev: true });

  it("includes every core directive", () => {
    for (const name of [
      "default-src",
      "script-src",
      "style-src",
      "img-src",
      "font-src",
      "connect-src",
      "media-src",
      "frame-src",
      "worker-src",
      "object-src",
      "base-uri",
      "form-action",
      "frame-ancestors",
    ]) {
      expect(() => directive(prod, name)).not.toThrow();
    }
  });

  it("embeds the nonce and strict-dynamic in script-src only", () => {
    const script = directive(prod, "script-src");
    expect(script).toContain(`'nonce-${nonce}'`);
    expect(script).toContain("'strict-dynamic'");
    expect(script).toContain("'self'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(directive(prod, "style-src")).not.toContain(`'nonce-${nonce}'`);
  });

  it("allows unsafe-eval only in development", () => {
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(prod).not.toContain("unsafe-eval");
  });

  it("upgrades insecure requests only outside development", () => {
    expect(prod).toContain("upgrade-insecure-requests");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("forbids framing, plugins and base/form hijacking", () => {
    expect(directive(prod, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(prod, "object-src")).toEqual(["'none'"]);
    expect(directive(prod, "base-uri")).toEqual(["'self'"]);
    expect(directive(prod, "form-action")).toEqual(["'self'"]);
  });

  it("allows Firebase Auth and Vapi/Daily hosts in connect-src", () => {
    const connect = directive(prod, "connect-src");
    for (const host of [
      "'self'",
      "https://identitytoolkit.googleapis.com",
      "https://securetoken.googleapis.com",
      "https://www.googleapis.com",
      "https://firebaseinstallations.googleapis.com",
      "https://api.vapi.ai",
      "wss://api.vapi.ai",
      "https://*.vapi.ai",
      "https://*.daily.co",
      "wss://*.daily.co",
    ]) {
      expect(connect).toContain(host);
    }
  });

  it("allows jsDelivr icons, self-hosted fonts, mic media and blob workers", () => {
    expect(directive(prod, "img-src")).toEqual(
      expect.arrayContaining(["'self'", "blob:", "data:", "https://cdn.jsdelivr.net"]),
    );
    expect(directive(prod, "font-src")).toEqual(["'self'"]);
    expect(directive(prod, "media-src")).toEqual(["'self'", "blob:", "mediastream:"]);
    expect(directive(prod, "worker-src")).toEqual(["'self'", "blob:"]);
    expect(directive(prod, "frame-src")).toContain("https://*.daily.co");
  });

  it("keeps the nonce parseable the way Next extracts it", () => {
    const script = directive(prod, "script-src");
    const match = script
      .map((s) => s.match(/^'nonce-([A-Za-z0-9+/_-]+={0,2})'$/))
      .find(Boolean);
    expect(match?.[1]).toBe(nonce);
  });
});

describe("generateNonce", () => {
  it("returns unique base64 values of 16 bytes", () => {
    const nonces = new Set(Array.from({ length: 50 }, () => generateNonce()));
    expect(nonces.size).toBe(50);
    for (const n of nonces) {
      expect(n).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    }
  });

  it("produces a different policy per call", () => {
    const a = buildCsp({ nonce: generateNonce(), isDev: false });
    const b = buildCsp({ nonce: generateNonce(), isDev: false });
    expect(a).not.toBe(b);
  });
});

describe("enforcement switch", () => {
  it("enforces only when CSP_ENFORCE is exactly 'true'", () => {
    expect(isCspEnforced("true")).toBe(true);
    for (const v of [undefined, "", "false", "1", "TRUE", "yes"]) {
      expect(isCspEnforced(v)).toBe(false);
    }
  });

  it("picks the header by mode", () => {
    expect(cspHeaderName(true)).toBe("Content-Security-Policy");
    expect(cspHeaderName(false)).toBe("Content-Security-Policy-Report-Only");
  });
});
