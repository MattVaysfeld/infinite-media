"use client";

import type { CSSProperties } from "react";
import { DEFAULT_WEIGHTS, type Weights } from "@/lib/media";

const NAMES = ["Prompt", "Vibe", "My list"];
const amount = (w: number) => (w === 0 ? "Off" : w < 34 ? "A little" : w < 67 ? "Some" : "A lot");

export function Settings({ weights, onChange, onDone }: {
  weights: Weights;
  onChange: (weights: Weights) => void;
  onDone: () => void;
}) {
  return (
    <section className="settings" aria-label="Settings">
      <h1>What counts most?</h1>
      {NAMES.map((name, i) => (
        <label key={name} className="box slider" style={{ "--v": `${weights[i]}%` } as CSSProperties}>
          <i />
          <span>{name}</span>
          <output>{amount(weights[i])}</output>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={name}
            aria-valuetext={amount(weights[i])}
            value={weights[i]}
            onChange={(e) => onChange(weights.map((w, j) => (j === i ? Number(e.target.value) : w)) as Weights)}
          />
        </label>
      ))}
      <p>Anything you leave blank or turn off is ignored. With nothing to go on, your picks are random.</p>
      <div className="end">
        <button type="button" className="go white" onClick={onDone}>Done</button>
        <button type="button" className="quiet" onClick={() => onChange(DEFAULT_WEIGHTS)}>Reset</button>
      </div>
    </section>
  );
}
