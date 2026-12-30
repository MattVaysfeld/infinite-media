import "server-only";
import { catalog, pack, toTitle, type Item } from "./catalog";
import { describe, embedTitle } from "./gemini";
import { Recent } from "./limits";
import type { Listed, Match } from "./media";
import { articleFromLink, cleanTitle, guessType, storyText, typeFromIntro } from "./wiki-text";

/** A problem worth showing to the person adding a title. */
export class AddProblem extends Error {}

const MIN_TEXT = 300;

/** Only the person running the site on their own computer can change the catalog. */
export function canEdit(request: Request): boolean {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  return process.env.NODE_ENV === "development" && (host === "localhost" || host === "127.0.0.1");
}

async function getJson<T>(site: string, query: Record<string, string>): Promise<T> {
  const url = `https://${site}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...query })}`;
  const load = () => fetch(url, {
    headers: { "user-agent": "InfiniteMediaPrototype/0.1 (node)" },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  let response = await load();
  for (let tries = 0; tries < 2 && response?.status === 429; tries++) {
    const seconds = Number(response.headers.get("retry-after")) || 2;
    if (seconds > 5) break; // Too long to keep someone waiting.
    await new Promise((done) => setTimeout(done, seconds * 1000 + 200));
    response = await load();
  }
  const wait = Math.min(Number(response?.headers.get("retry-after")) || 10, 120);
  const reply = response?.ok ? await response.json().catch(() => null) : null;
  // Errors and partial answers can arrive as a success. They must not look like "nothing found".
  if (!reply || reply.error || (query.action === "query" && !reply.batchcomplete)) {
    console.warn(`${site} didn't answer: ${response?.status ?? "no reply"} ${reply?.error?.code ?? (reply ? "partial" : "")}`);
    throw new AddProblem(`Wikipedia is busy. Try again in ${wait} seconds.`);
  }
  return reply as T;
}

type Page = {
  title: string;
  index?: number;
  missing?: boolean;
  description?: string;
  extract?: string;
  pageprops?: { wikibase_item?: string };
};
const typeOf = (page: Page) => guessType(page.description ?? "") ?? typeFromIntro(page.extract ?? "");
type Pages = { query?: { pages?: Page[] } };

const lookups = new Recent<Pages>(300);

export async function findOnWikipedia(text: string): Promise<Match[]> {
  const article = articleFromLink(text);
  const source: Record<string, string> = article
    ? { titles: article, redirects: "1", prop: "pageprops|description|extracts", exintro: "1", explaintext: "1" }
    : { generator: "search", gsrsearch: text, gsrlimit: "20" };
  const key = text.toLowerCase();
  const result = lookups.get(key) ?? await getJson<Pages>("en.wikipedia.org", {
    action: "query", prop: "pageprops|description", ppprop: "wikibase_item", ...source,
  });
  lookups.set(key, result);
  return (result.query?.pages ?? [])
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((page) => {
      const id = page.pageprops?.wikibase_item;
      const type = typeOf(page);
      return id && type
        ? [{ id, type, page: page.title, title: cleanTitle(page.title), description: page.description ?? "", known: !!catalog.get(id) }]
        : [];
    })
    .slice(0, 8);
}

type Claim = { mainsnak: { datavalue?: { value: { time?: string } } } };
type Entity = { claims?: Record<string, Claim[]>; sitelinks?: Record<string, unknown> };

async function facts(id: string) {
  const { entities } = await getJson<{ entities: Record<string, Entity> }>("www.wikidata.org", {
    action: "wbgetentities", ids: id, props: "claims|sitelinks",
  });
  const years = ["P577", "P580"]
    .flatMap((p) => entities[id]?.claims?.[p] ?? [])
    .map((c) => parseInt(c.mainsnak.datavalue?.value.time ?? "", 10))
    .filter(Number.isFinite);
  return { year: years.length ? Math.min(...years) : null, links: Object.keys(entities[id]?.sitelinks ?? {}).length };
}

/** The article name in a request, or null if it isn't usable. "|" would ask Wikipedia for several pages. */
export function readPage(body: unknown): string | null {
  const page = (body as { page?: unknown } | null)?.page;
  return typeof page === "string" && page.trim() && page.length <= 300 && !page.includes("|") ? page.trim() : null;
}

async function readArticle(article: string) {
  const result = await getJson<Pages>("en.wikipedia.org", {
    action: "query", prop: "extracts|pageprops|description", explaintext: "1", ppprop: "wikibase_item", redirects: "1", titles: article,
  });
  const page = result.query?.pages?.[0];
  const id = page?.pageprops?.wikibase_item;
  const type = page && typeOf(page);
  if (!page || !id || !type) throw new AddProblem("That page isn't about a show, movie, game or book.");
  return { id, type, page: page.title, title: cleanTitle(page.title), text: storyText(page.extract ?? "") };
}

function longEnough(text: string) {
  if (text.length < MIN_TEXT) throw new AddProblem("Its Wikipedia article is too short to compare with other titles.");
}

function explain(error: unknown): never {
  if (error instanceof AddProblem) throw error;
  console.error(error);
  throw new AddProblem("The free AI is busy, so the title wasn't added. Try again in a minute.");
}

const prepared = new Recent<Listed>(500);

/** Everything a visitor's browser needs to keep a title on their list. The catalog doesn't change. */
export async function prepareForList(article: string): Promise<Listed> {
  const { id, type, page, title, text } = await readArticle(article);
  const known = catalog.get(id);
  if (known) return toTitle(known);
  const before = prepared.get(id);
  if (before) return before;
  longEnough(text);
  const [{ year }, vector] = await Promise.all([facts(id), embedTitle(page, text)]).catch(explain);
  const listed = { id, type, title, year, page, vector: pack(vector) };
  prepared.set(id, listed);
  return listed;
}

/** Prepare one Wikipedia article the way the Python scripts do, then save it to the catalog. */
export async function addTitle(article: string): Promise<Item> {
  const { id, type, page, title, text } = await readArticle(article);
  if (catalog.get(id)) throw new AddProblem("That title is already in the catalog.");
  longEnough(text);

  const [known, vector, notes] = await Promise.all([
    facts(id),
    embedTitle(page, text),
    describe(page, type, text),
  ]).catch(explain);
  const item: Item = {
    id, type, title, ...known,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`,
    ...notes,
    summary: text.slice(0, 700).split(/\s+/).join(" "),
    added: true,
  };
  await catalog.add(item, vector);
  return item;
}
