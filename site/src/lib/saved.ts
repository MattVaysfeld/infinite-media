import { useSyncExternalStore } from "react";
import { DEFAULT_WEIGHTS, MAX_LIST, type Listed, type Weights } from "./media";

/** The visitor's list and sliders, kept in their own browser. */
type Saved = { list: Listed[]; weights: Weights };

const KEY = "infinite-media";
const EMPTY: Saved = { list: [], weights: DEFAULT_WEIGHTS };
const listeners = new Set<() => void>();
let current: Saved | null = null;

const isTitle = (t: Listed) => typeof t?.id === "string" && typeof t.title === "string" && typeof t.type === "string";

function read(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved) return EMPTY;
    const good = Array.isArray(saved.weights) && saved.weights.length === 3 && saved.weights.every((w: unknown) => typeof w === "number" && w >= 0 && w <= 100);
    return {
      list: Array.isArray(saved.list) ? saved.list.filter(isTitle).slice(0, MAX_LIST) : [],
      weights: good ? saved.weights : DEFAULT_WEIGHTS,
    };
  } catch {
    return EMPTY; // Storage can be blocked or damaged. The site still works without it.
  }
}

const snapshot = () => (current ??= read());

export function save(change: Partial<Saved>) {
  current = { ...snapshot(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const fromOtherTab = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    current = null;
    listener();
  };
  listeners.add(listener);
  addEventListener("storage", fromOtherTab);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", fromOtherTab);
  };
}

export const useSaved = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);
