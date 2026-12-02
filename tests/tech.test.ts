import { describe, expect, it } from "vitest";

import {
  coverForId,
  FALLBACK_TECH_ICON,
  normalizeTechName,
  parseTechStack,
  techIconUrl,
} from "@/lib/tech";

describe("normalizeTechName", () => {
  it("maps common spellings to one devicon slug", () => {
    expect(normalizeTechName("React.js")).toBe("react");
    expect(normalizeTechName("reactjs")).toBe("react");
    expect(normalizeTechName("Next.js")).toBe("nextjs");
    expect(normalizeTechName("  Node JS ")).toBe(normalizeTechName("nodejs"));
  });

  it("returns null for unknown technologies", () => {
    expect(normalizeTechName("Definitely Not A Framework")).toBeNull();
  });
});

describe("techIconUrl", () => {
  it("builds a CDN url for known technologies", () => {
    expect(techIconUrl("React")).toBe(
      "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg"
    );
  });

  it("falls back to the local icon", () => {
    expect(techIconUrl("???")).toBe(FALLBACK_TECH_ICON);
  });
});

describe("parseTechStack", () => {
  it("splits, trims and removes blanks", () => {
    expect(parseTechStack(" React , ,Node.js,\nTypeScript ")).toEqual([
      "React",
      "Node.js",
      "TypeScript",
    ]);
  });

  it("removes case-insensitive duplicates, keeping the first spelling", () => {
    expect(parseTechStack("React, react, REACT, Vue")).toEqual(["React", "Vue"]);
  });

  it("returns an empty list for empty input", () => {
    expect(parseTechStack("  ,  ")).toEqual([]);
  });
});

describe("coverForId", () => {
  it("is stable for the same id", () => {
    expect(coverForId("abc123")).toBe(coverForId("abc123"));
    expect(coverForId("abc123")).toMatch(/^\/covers\/[a-z]+\.png$/);
  });
});
