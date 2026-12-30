"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { kindAndYear, plain, TYPES, VIBE_COLOR, type Entry, type Title, type TypeChoice } from "@/lib/media";
import { AddTitle } from "./add-title";
import { Sheet } from "./sheet";
import { TypeTabs } from "./type-tabs";

export function Catalog({ list, onAdd }: { list: Title[]; onAdd: (title: Title) => void }) {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [problem, setProblem] = useState("");
  const [type, setType] = useState<TypeChoice>("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [visit, setVisit] = useState(0); // Gives each opening of the add panel a fresh start.

  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/catalog", { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((reply: { items: Entry[]; canEdit: boolean }) => {
        setItems(reply.items);
        setCanEdit(reply.canEdit);
      })
      .catch(() => {
        if (!stop.signal.aborted) setProblem("The catalog didn't load. Reload the page to try again.");
      });
    return () => stop.abort();
  }, []);

  const q = plain(query);
  const shown = (items ?? [])
    .filter((i) => (type === "all" || i.type === type) && (!q || plain(`${i.title} ${i.vibes.join(" ")} ${i.blurb}`).includes(q)))
    .sort((a, b) =>
      Number(!!q && plain(b.title).includes(q)) - Number(!!q && plain(a.title).includes(q))
      || Number(!!b.added) - Number(!!a.added)
      || b.links - a.links);
  const openAdd = () => {
    setVisit(visit + 1);
    setAdding(true);
  };
  async function remove(entry: Entry) {
    setProblem("");
    const response = await fetch(`/api/catalog?id=${entry.id}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) setItems((all) => all && all.filter((i) => i.id !== entry.id));
    else setProblem(`${entry.title} couldn't be removed. Try again.`);
  }

  return (
    <section className="results catalog" aria-label="Catalog">
      <h1>Catalog</h1>
      <div className="box panel">
        <TypeTabs type={type} onChange={setType} />
        <div className="look">
          <input
            className="find" type="search" autoComplete="off" maxLength={80} aria-label="Search the catalog"
            placeholder="Title, vibe or subject" value={query} onChange={(e) => setQuery(e.target.value)}
          />
          {canEdit && <button type="button" className="white" onClick={openAdd}>Add a title</button>}
        </div>
      </div>
      <p className="note" role="status">
        {items && `${shown.length} ${type === "all" ? (shown.length === 1 ? "title" : "titles") : TYPES.find((t) => t.id === type)!.label.toLowerCase()}`}
      </p>
      {problem && <p className="wrong" role="alert">{problem}</p>}
      {items && !shown.length && (
        <p className="note">Nothing here matches.{canEdit && " Use Add a title to look it up on Wikipedia."}</p>
      )}
      <ul className="shelf">
        {shown.map((i) => (
          <li key={i.id} style={{ "--c1": VIBE_COLOR[i.vibes[0]], "--c2": VIBE_COLOR[i.vibes[1] ?? i.vibes[0]] } as CSSProperties}>
            <small>{kindAndYear(i)}{i.added && ", added by you"}</small>
            <h2>{i.title}</h2>
            <p>{i.blurb}</p>
            <small className="feel">{i.vibes.join(", ")}</small>
            <div className="links">
              <a href={i.url} target="_blank" rel="noreferrer" aria-label={`${i.title} on Wikipedia`}>Wikipedia</a>
              {list.some((t) => t.id === i.id)
                ? <span>On my list</span>
                : <button type="button" onClick={() => onAdd(i)} aria-label={`Add ${i.title} to my list`}>Add to my list</button>}
              {canEdit && i.added && <button type="button" onClick={() => remove(i)} aria-label={`Remove ${i.title} from the catalog`}>Remove</button>}
            </div>
          </li>
        ))}
      </ul>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a title" className="sheet">
        <AddTitle key={visit} start={shown.length ? "" : query} onAdded={(entry) => setItems((all) => [entry, ...(all ?? [])])} />
      </Sheet>
    </section>
  );
}
