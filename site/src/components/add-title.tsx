"use client";

import { useState } from "react";
import { ask } from "@/lib/ask";
import { TYPE_NAME, type Entry, type Match } from "@/lib/media";

export function AddTitle({ start, onAdded }: { start: string; onAdded: (entry: Entry) => void }) {
  const [query, setQuery] = useState(start);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [adding, setAdding] = useState("");
  const [problem, setProblem] = useState("");
  const working = looking || !!adding;

  async function look() {
    if (!query.trim() || working) return;
    setLooking(true);
    setProblem("");
    setMatches(null);
    try {
      setMatches(await ask<Match[]>(`/api/lookup?q=${encodeURIComponent(query.trim())}`));
    } catch (error) {
      setProblem((error as Error).message);
    }
    setLooking(false);
  }

  async function add(match: Match) {
    setAdding(match.id);
    setProblem("");
    try {
      onAdded(await ask<Entry>("/api/catalog", { page: match.page }));
      setMatches((all) => all && all.map((m) => (m.id === match.id ? { ...m, known: true } : m)));
    } catch (error) {
      setProblem((error as Error).message);
    }
    setAdding("");
  }

  return (
    <>
      <p>Search Wikipedia by name, or paste a link to an article.</p>
      <form className="look" onSubmit={(e) => {
        e.preventDefault();
        look();
      }}>
        <input
          className="find" type="search" autoComplete="off" maxLength={300} aria-label="Name or Wikipedia link"
          placeholder="Name or link" value={query} onChange={(e) => setQuery(e.target.value)}
        />
        <button className="white" disabled={working}>{looking ? "Looking" : "Search"}</button>
      </form>
      <p role="alert" className="wrong">{problem}</p>
      <div className="rows">
        {matches?.map((m) => (
          <button key={m.id} type="button" disabled={m.known || working} onClick={() => add(m)}>
            <span>{m.title}<small>{TYPE_NAME[m.type]}{m.description && `: ${m.description}`}</small></span>
            <em>{adding === m.id ? "Adding" : m.known ? "In catalog" : "Add"}</em>
          </button>
        ))}
        {matches?.length === 0 && <p role="status">No show, movie, game or book found. Try the full name, or paste its Wikipedia link.</p>}
      </div>
    </>
  );
}
