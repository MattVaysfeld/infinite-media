"use client";

import type { CSSProperties } from "react";
import { kindAndYear, VIBE_COLOR, type Pick } from "@/lib/media";
import { Cover } from "./silk";

export function Picks({ picks, onAdd }: { picks: Pick[]; onAdd: (pick: Pick) => void }) {
  return (
    <div className="grid">
      {picks.map((p, i) => (
        <article
          key={p.id}
          className="box"
          style={{ "--i": i, "--c1": VIBE_COLOR[p.vibes[0]], "--c2": VIBE_COLOR[p.vibes[1] ?? p.vibes[0]] } as CSSProperties}
        >
          <Cover id={p.id} vibes={p.vibes} />
          <div className="text">
            <small>{kindAndYear(p)}</small>
            <h2>{p.title}</h2>
            <p>{p.blurb}</p>
            <p className="why"><b>Why this pick</b>{p.why}</p>
            <div className="links">
              <a href={p.url} target="_blank" rel="noreferrer" aria-label={`${p.title} on Wikipedia`}>Wikipedia</a>
              <button type="button" onClick={() => onAdd(p)} aria-label={`Add ${p.title} to my list`}>Add to my list</button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
