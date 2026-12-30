import vibeData from "@/data/vibes.json";

/** Types and lists shared by the browser and the server. */
export type MediaType = "show" | "movie" | "game" | "book";
export type TypeChoice = MediaType | "all";

export const TYPES: { id: TypeChoice; label: string }[] = [
  { id: "all", label: "Anything" },
  { id: "show", label: "Shows" },
  { id: "movie", label: "Movies" },
  { id: "game", label: "Games" },
  { id: "book", label: "Books" },
];
export const TYPE_NAME: Record<MediaType, string> = {
  show: "Show",
  movie: "Movie",
  game: "Game",
  book: "Book",
};

export const VIBES = vibeData.map((v) => v.name);
export const VIBE_COLOR: Record<string, string> = Object.fromEntries(
  vibeData.map((v) => [v.name, v.color]),
);

/** How much the prompt, vibe and list count, from 0 (off) to 100. */
export type Weights = [prompt: number, vibe: number, list: number];
export const DEFAULT_WEIGHTS: Weights = [60, 60, 60];

export type Title = { id: string; type: MediaType; title: string; year: number | null };
/**
 * A title on My list. One from outside the catalog carries its Wikipedia article name and its
 * packed embedding, because nothing about it is kept on the server.
 */
export type Listed = Title & { page?: string; vector?: string };
/** One title on the Catalog page. */
export type Entry = Title & { url: string; blurb: string; vibes: string[]; links: number; added?: boolean };
/** A Wikipedia article that could be added. */
export type Match = { id: string; type: MediaType; page: string; title: string; description: string; known: boolean };
export type Pick = Title & { url: string; blurb: string; vibes: string[]; why: string };

export type RecommendRequest = {
  type: TypeChoice;
  prompt: string;
  vibes: string[];
  list: string[];
  /** The listed titles that came with their own embedding. */
  extras: Listed[];
  weights: Weights;
  /** Titles already shown, for "Five more". */
  exclude: string[];
};
export type RecommendResponse = {
  /** The first five are shown. The rest fill gaps when a pick is added to the list. */
  picks: Pick[];
  random: boolean;
  /** Set when something was limited, such as AI being unavailable. */
  notice?: string;
};

export const SHOWN = 5;
export const MAX_PROMPT = 300;
export const MAX_LIST = 500;
/** The most titles from outside the catalog that one search uses, newest first. */
export const MAX_EXTRAS = 100;

/** Lowercase letters and numbers only, so "Half-Life" and "half life" match. */
export const plain = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export const kindAndYear = (t: Title) => TYPE_NAME[t.type] + (t.year ? `, ${t.year}` : "");
