import { interviewCovers, mappings } from "@/constants";

const TECH_ICON_BASE_URL = "https://cdn.jsdelivr.net/gh/devicons/devicon/icons";

export const FALLBACK_TECH_ICON = "/tech.svg";
export const MAX_TECH_ITEMS = 10;

/** Maps a free-form technology name ("React.js", "Node JS") to its devicon slug. */
export function normalizeTechName(tech: string): string | null {
  const key = tech.toLowerCase().replace(/\.js$/, "").replace(/\s+/g, "");
  return (mappings as Record<string, string>)[key] ?? null;
}

/** Icon URL for a technology, or the local fallback when the name is unknown. */
export function techIconUrl(tech: string): string {
  const slug = normalizeTechName(tech);
  return slug
    ? `${TECH_ICON_BASE_URL}/${slug}/${slug}-original.svg`
    : FALLBACK_TECH_ICON;
}

/** Splits "React, Node.js , react" into a trimmed, de-duplicated list. */
export function parseTechStack(input: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of input.split(/[,\n]/)) {
    const tech = raw.trim();
    if (!tech) continue;

    const key = tech.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    result.push(tech);
  }

  return result;
}

export function randomCover(): string {
  const index = Math.floor(Math.random() * interviewCovers.length);
  return `/covers${interviewCovers[index]}`;
}

/** Stable cover for interviews saved before `coverImage` was stored. */
export function coverForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return `/covers${interviewCovers[hash % interviewCovers.length]}`;
}
