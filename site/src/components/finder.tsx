"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import {
  MAX_EXTRAS, MAX_PROMPT, SHOWN, TYPES, VIBE_COLOR, VIBES,
  type Listed, type Pick, type RecommendRequest, type RecommendResponse, type TypeChoice, type Weights,
} from "@/lib/media";
import { save, useSaved } from "@/lib/saved";
import { calmMotion } from "@/lib/silk";
import { Catalog } from "./catalog";
import { MyList } from "./my-list";
import { Picks } from "./picks";
import { Settings } from "./settings";
import { Sheet } from "./sheet";
import { SilkBackdrop } from "./silk";
import { TypeTabs } from "./type-tabs";

type View = "home" | "picks" | "settings" | "catalog";
type Results = RecommendResponse & { summary: string; weights: Weights; seen: string[] };

const GLOW: Record<View, number> = { home: 1, settings: 0.7, picks: 0.35, catalog: 0.35 };
/** Long enough for the search animation to read as deliberate instead of a flicker. */
const SHORTEST_SEARCH = 700;

/** Change the page with the panel gliding into its new shape, where the browser supports it. */
function glide(change: () => void) {
  if (!document.startViewTransition || document.hidden || calmMotion().matches) return change();
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}

export function Finder() {
  const { list, weights } = useSaved();
  const [view, setView] = useState<View>("home");
  const [cameFrom, setCameFrom] = useState<View>("home");
  const [type, setType] = useState<TypeChoice>("all");
  const [prompt, setPrompt] = useState("");
  const [vibes, setVibes] = useState<string[]>([]);
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<"list" | "about" | null>(null);
  const [listUsed, setListUsed] = useState(false); // Load My list on first use, then keep it for the closing animation.
  const search = useRef<AbortController>(null);

  useEffect(() => () => search.current?.abort(), []);

  const text = prompt.trim();
  const used = [text && weights[0], vibes.length && weights[1], list.length && weights[2]].map(Boolean);
  const go = (next: View) => glide(() => {
    setView(next);
    scrollTo(0, 0);
  });
  const stop = () => {
    search.current?.abort();
    setBusy(false);
  };

  async function find(seen: string[] = [], onList: Listed[] = list) {
    search.current?.abort();
    const mine = (search.current = new AbortController());
    setBusy(true);
    setError("");
    const ask: RecommendRequest = { type, prompt: text, vibes, list: onList.map((t) => t.id), extras: onList.filter((t) => t.vector).slice(0, MAX_EXTRAS), weights, exclude: seen };
    const summary = [
      TYPES.find((t) => t.id === type)!.label,
      used[1] && vibes.join(", ").toLowerCase(),
      used[0] && `“${text}”`,
      used[2] && "my list",
    ].filter(Boolean).join(", ");
    try {
      const [response] = await Promise.all([
        fetch("/api/recommend", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(ask),
          signal: mine.signal,
        }),
        new Promise((done) => setTimeout(done, calmMotion().matches ? 0 : SHORTEST_SEARCH)),
      ]);
      const reply: RecommendResponse & { error?: string } = await response.json();
      if (mine.signal.aborted) return;
      if (!response.ok) throw new Error(reply.error);
      if (!reply.picks.length && seen.length) return find([], onList); // Seen everything, so start over.
      const shown = reply.picks.slice(0, SHOWN).map((p) => p.id);
      setBusy(false);
      glide(() => {
        setResults({ ...reply, summary, weights, seen: [...seen, ...shown] });
        setView("picks");
        scrollTo(0, 0);
      });
    } catch (problem) {
      if (mine.signal.aborted) return;
      setBusy(false);
      const known = problem instanceof Error && !(problem instanceof TypeError || problem instanceof SyntaxError);
      setError((known && problem.message) || "The search didn't go through. Check your connection and try again.");
    }
  }

  const add = (title: Listed) => {
    if (!list.some((t) => t.id === title.id)) {
      const { id, type, title: name, year, page, vector } = title;
      save({ list: [{ id, type, title: name, year, ...(vector && { page, vector }) }, ...list] });
    }
  };
  /** Adding a pick to the list makes room for the next one. */
  const addPick = (pick: Pick) => {
    add(pick);
    if (!results) return;
    const picks = results.picks.filter((p) => p.id !== pick.id);
    const next = picks[SHOWN - 1];
    if (!picks.length) return void go("home");
    setResults({ ...results, picks, seen: next ? [...results.seen, next.id] : results.seen });
  };
  const follow = (e: PointerEvent) => {
    const box = (e.target as Element).closest<HTMLElement>(".box");
    if (!box) return;
    const r = box.getBoundingClientRect();
    box.style.setProperty("--x", `${e.clientX - r.left}px`);
    box.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <div className={busy ? "app busy" : "app"} onPointerMove={follow}>
      <SilkBackdrop vibes={vibes} glow={GLOW[view]} busy={busy} />
      <header>
        <button type="button" className="name" onClick={() => {
          stop();
          setError("");
          setPrompt("");
          setVibes([]);
          setType("all");
          go("home");
        }}>Infinite Media</button>
        <nav>
          <button type="button" aria-current={view === "catalog" ? "page" : undefined} onClick={() => {
            if (view === "catalog") return;
            stop();
            go("catalog");
          }}>Catalog</button>
          <button type="button" aria-current={view === "settings" ? "page" : undefined} onClick={() => {
            if (view === "settings") return;
            stop();
            setCameFrom(view);
            go("settings");
          }}>Settings</button>
          <button type="button" onClick={() => setOpen("about")}>About</button>
        </nav>
      </header>

      <main>
        {view === "home" && (
          <section aria-label="Search">
            <h1>What&apos;s next?</h1>
            <form className="box panel" onSubmit={(e) => {
              e.preventDefault();
              find();
            }}>
              <TypeTabs type={type} onChange={setType} />
              <textarea
                rows={2}
                maxLength={MAX_PROMPT}
                aria-label="Describe what you want"
                placeholder="Describe what you want"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  if (!busy) find();
                }}
              />
              <div className="vibes" role="group" aria-label="Vibe">
                {VIBES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    style={{ "--c": VIBE_COLOR[v] } as CSSProperties}
                    aria-pressed={vibes.includes(v)}
                    onClick={() => setVibes(vibes.includes(v) ? vibes.filter((x) => x !== v) : [...vibes, v])}
                  >{v}</button>
                ))}
              </div>
              <div className="foot">
                <button type="button" className="open-list" onClick={() => {
                  setListUsed(true);
                  setOpen("list");
                }}>
                  My list <span>{list.length}</span>
                </button>
                <button className="go white" disabled={busy}>
                  {busy ? "Searching" : used.some(Boolean) ? "Recommend" : "Surprise me"}
                </button>
              </div>
            </form>
            <p className="problem" role="alert">{error}</p>
          </section>
        )}

        {view === "picks" && results && (
          <section className="results" aria-label="Picks">
            <div className="box bar">
              <button type="button" className="summary" aria-label={`Edit search: ${results.summary}`} onClick={() => {
                stop();
                go("home");
              }}>{results.summary}{results.random && ", picked at random"}</button>
              <button type="button" onClick={() => {
                stop();
                go("home");
              }}>Edit</button>
              <button type="button" disabled={busy} onClick={() => find(results.seen)}>Five more</button>
            </div>
            {results.picks.length
              ? <Picks picks={results.picks.slice(0, SHOWN)} onAdd={addPick} />
              : <p className="problem">There&apos;s nothing left to suggest. Try another type, or take something off your list.</p>}
            <p className="note" role="status">{error || results.notice}</p>
          </section>
        )}

        {view === "catalog" && <Catalog list={list} onAdd={add} />}

        {view === "settings" && (
          <Settings
            weights={weights}
            onChange={(w) => save({ weights: w })}
            onDone={() => {
              const changed = results?.weights.some((w, i) => w !== weights[i]);
              if (cameFrom === "picks" && changed) find();
              go(cameFrom);
            }}
          />
        )}
      </main>

      <Sheet open={open === "list"} onClose={() => setOpen(null)} title="My list" className="sheet">
        {listUsed && (
          <MyList list={list} onAdd={add} onRemove={(id) => save({ list: list.filter((t) => t.id !== id) })} />
        )}
      </Sheet>
      <Sheet open={open === "about"} onClose={() => setOpen(null)} title="About" className="about">
        <p>Infinite Media compares what you ask for with descriptions of shows, movies, games and books, then uses AI to pick five and explain why. It can only choose titles the search found, so it can&apos;t make one up.</p>
        <p>Descriptions are based on Wikipedia articles, used under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, and facts come from Wikidata. Your list and settings are saved only in your browser. Prompts go to a free Google AI service that may use and review them, so leave out personal information.</p>
        <p>Made by Matt at <a href="https://motya.dev">motya.dev</a>.</p>
      </Sheet>
    </div>
  );
}
