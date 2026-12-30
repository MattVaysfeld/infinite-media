"use client";

import { useEffect, useRef, useState } from "react";
import { ask } from "@/lib/ask";
import { kindAndYear, TYPE_NAME, type Entry, type Listed, type Match, type Title } from "@/lib/media";
import { articleFromLink } from "@/lib/wiki-text";

type Found = { query: string; titles: Title[]; failed?: boolean };
type Wiki = { query: string; matches: Match[] | null };

async function lookUp(query: string, signal?: AbortSignal): Promise<Title[]> {
  const response = await fetch(`/api/titles?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error(`Title search failed with ${response.status}`);
  return response.json();
}

function Row({ name, detail, action, disabled, onClick }: {
  name: string;
  detail: string;
  action: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}>
      <span>{name}<small>{detail}</small></span>
      <em>{action}</em>
    </button>
  );
}

export function MyList({ list, onAdd, onRemove }: {
  list: Listed[];
  onAdd: (title: Listed) => void;
  onRemove: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [wiki, setWiki] = useState<Wiki | null>(null);
  const [working, setWorking] = useState(""); // The id being added, if any.
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState<{ known: string[]; canEdit: boolean }>({ known: [], canEdit: false });
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim();
  const isLink = !!articleFromLink(q);
  const outside = list.filter((t) => t.vector).map((t) => t.id).join(",");

  useEffect(() => {
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        setFound({ query: q, titles: await lookUp(q, stop.signal) });
      } catch {
        if (!stop.signal.aborted) setFound({ query: q, titles: [], failed: true });
      }
    }, q ? 120 : 0);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [q]);

  // Find out which titles could still be added to the catalog, and whether this person may add them.
  useEffect(() => {
    if (!outside) return;
    let current = true;
    ask<typeof status>(`/api/catalog?ids=${outside}`).then((s) => current && setStatus(s), () => {});
    return () => {
      current = false;
    };
  }, [outside]);

  const unlisted = (titles: Title[]) => titles.filter((t) => !list.some((l) => l.id === t.id));
  const options = unlisted(found?.titles ?? []);
  const current = found?.query === q;
  const results = wiki?.query === q ? wiki : null;
  const add = (title: Listed) => {
    onAdd(title);
    setQuery("");
    setWiki(null);
    setProblem("");
    input.current?.focus();
  };

  async function searchWikipedia() {
    if (results && !results.matches) return; // Already looking.
    setProblem("");
    setWiki({ query: q, matches: null });
    try {
      const matches = await ask<Match[]>(`/api/lookup?q=${encodeURIComponent(q)}`);
      setWiki((now) => (now?.query === q ? { query: q, matches } : now));
    } catch (error) {
      setWiki((now) => (now?.query === q ? null : now));
      setProblem((error as Error).message);
    }
  }

  async function addMatch(match: Match) {
    if (working) return;
    setWorking(match.id);
    setProblem("");
    try {
      add(await ask<Listed>("/api/media", { page: match.page }));
    } catch (error) {
      setProblem((error as Error).message);
    }
    setWorking("");
  }

  async function addToCatalog(title: Listed) {
    if (working) return;
    setWorking(title.id);
    setProblem("");
    try {
      await ask<Entry>("/api/catalog", { page: title.page });
      setStatus((s) => ({ ...s, known: [...s.known, title.id] }));
    } catch (error) {
      setProblem((error as Error).message);
    }
    setWorking("");
  }

  /** Enter can come before the matches do, so look them up again instead of ignoring it. */
  const enter = async () => {
    if (!q || results) return;
    if (isLink) return void searchWikipedia();
    const titles = current ? found.titles : await lookUp(q).catch(() => []);
    if (input.current?.value.trim() !== q) return;
    const [first] = unlisted(titles);
    if (first) add(first);
    else if (!titles.length) searchWikipedia();
  };

  return (
    <>
      <p>What you&apos;ve watched, played or read. Picks are based on it and never repeat it.</p>
      <input
        ref={input}
        className="find"
        type="search"
        autoComplete="off"
        maxLength={300}
        aria-label="Title or Wikipedia link to add"
        placeholder="Title or Wikipedia link"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setProblem("");
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          enter();
        }}
      />
      {problem && <p className="wrong" role="alert">{problem}</p>}
      <div className="rows">
        {q && results?.matches ? (
          <>
            {results.matches.map((m) => {
              const listed = list.some((t) => t.id === m.id);
              return (
                <Row
                  key={m.id}
                  name={m.title}
                  detail={TYPE_NAME[m.type] + (m.description && `: ${m.description}`)}
                  action={working === m.id ? "Adding" : listed ? "On your list" : "Add"}
                  disabled={listed || !!working}
                  onClick={() => addMatch(m)}
                />
              );
            })}
            {!results.matches.length && (
              <p role="status">
                {isLink
                  ? "That page isn't about a show, movie, game or book."
                  : "No show, movie, game or book found. Try the full name, or paste its Wikipedia link."}
              </p>
            )}
          </>
        ) : q ? (
          <>
            {!isLink && options.map((t) => (
              <Row key={t.id} name={t.title} detail={kindAndYear(t)} action="Add" onClick={() => add(t)} />
            ))}
            {current && !isLink && !options.length && (found.failed || found.titles.length > 0) && (
              <p role="status">
                {found.failed ? "Search isn't working right now. Try again in a moment." : "That's already on your list."}
              </p>
            )}
            {(current || isLink) && (
              <button type="button" className="wiki" disabled={!!results} onClick={searchWikipedia}>
                <span>
                  {isLink ? "Use this Wikipedia link" : `Search Wikipedia for “${q}”`}
                  {!isLink && <small>{found?.titles.length || found?.failed ? "Not the one you meant?" : "It isn't in the catalog, but you can still add it."}</small>}
                </span>
                <em>{results ? "Looking" : "Search"}</em>
              </button>
            )}
          </>
        ) : list.length ? (
          list.map((t) => {
            const row = <Row key={t.id} name={t.title} detail={kindAndYear(t)} action="Remove" onClick={() => onRemove(t.id)} />;
            if (!t.vector || !status.canEdit || status.known.includes(t.id)) return row;
            return (
              <div key={t.id} className="outside">
                {row}
                <button type="button" className="keep" disabled={!!working} onClick={() => addToCatalog(t)} aria-label={`Add ${t.title} to the catalog`}>
                  {working === t.id ? "Adding" : "Add to catalog"}
                </button>
              </div>
            );
          })
        ) : (
          options.length > 0 && (
            <>
              <p>Nothing here yet. A few to start with:</p>
              {options.map((t) => <Row key={t.id} name={t.title} detail={kindAndYear(t)} action="Add" onClick={() => add(t)} />)}
            </>
          )
        )}
      </div>
    </>
  );
}
