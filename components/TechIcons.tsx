"use client";

import { useState } from "react";

import { FALLBACK_TECH_ICON, techIconUrl } from "@/lib/tech";

const VISIBLE = 4;

function TechIcon({ tech }: { tech: string }) {
  const [source, setSource] = useState(() => techIconUrl(tech));

  return (
    <li
      title={tech}
      className="-ml-2 flex size-8 items-center justify-center rounded-full border bg-secondary first:ml-0"
    >
      {/* Remote SVGs from a CDN; the image optimiser adds nothing here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={source}
        alt={tech}
        width={16}
        height={16}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="size-4"
        onError={() => setSource(FALLBACK_TECH_ICON)}
      />
    </li>
  );
}

export function TechIcons({ techStack }: { techStack: string[] }) {
  const visible = techStack.slice(0, VISIBLE);
  const hidden = techStack.length - visible.length;

  return (
    <ul className="flex items-center" aria-label="Tech stack">
      {visible.map((tech) => (
        <TechIcon key={tech} tech={tech} />
      ))}
      {hidden > 0 && (
        <li
          className="-ml-2 flex size-8 items-center justify-center rounded-full border bg-secondary text-xs font-medium"
          title={techStack.slice(VISIBLE).join(", ")}
        >
          +{hidden}
        </li>
      )}
    </ul>
  );
}
