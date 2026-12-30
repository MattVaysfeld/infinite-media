import "server-only";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import addedRaw from "@/data/added.json";
import raw from "@/data/catalog.json";
import vibeData from "@/data/vibes.json";
import { plain, type Entry, type MediaType, type Title } from "./media";

export type Item = Entry & { summary: string };
/** A title added from the Catalog page. These have their own file, so export_site.py can't erase them. */
type Added = Item & { vector: string };

/** Undo the one-byte packing from export_site.py, and give every vector a length of 1. */
export function unpack(packed: string, size: number): Float32Array[] {
  const bytes = Buffer.from(packed, "base64");
  const all = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length);
  return Array.from({ length: all.length / size }, (_, i) => {
    const vector = Float32Array.from(all.subarray(i * size, (i + 1) * size));
    const length = Math.hypot(...vector) || 1;
    return vector.map((v) => v / length);
  });
}

const items: Item[] = raw.items.map((item) => ({ ...item, type: item.type as MediaType }));
const vectors = unpack(raw.vectors, raw.size);
const vibeVectors = unpack(raw.vibes, raw.size);
const position = new Map(items.map((item, i) => [item.id, i]));
for (const { vector, ...item } of addedRaw as unknown as Added[]) {
  if (!position.has(item.id)) insert(item, unpack(vector, raw.size)[0]);
}

function insert(item: Item, vector: Float32Array) {
  position.set(item.id, items.length);
  items.push(item);
  vectors.push(vector);
}

/** One byte per number, like pack in export_site.py. */
export function pack(vector: Float32Array): string {
  const top = Math.max(...vector.map(Math.abs));
  return Buffer.from(Int8Array.from(vector, (v) => Math.round((v / top) * 127)).buffer).toString("base64");
}

let saving: Promise<unknown> = Promise.resolve();
/** Change the added titles on disk, one change at a time so none are lost. */
function saveAdded(change: (all: Added[]) => Added[]) {
  const file = path.join(process.cwd(), "src", "data", "added.json");
  const next = saving.then(async () => {
    const all = change(JSON.parse(await readFile(file, "utf8")));
    await writeFile(`${file}.tmp`, `${JSON.stringify(all, null, 1)}\n`);
    await rename(`${file}.tmp`, file);
  });
  saving = next.catch(() => {});
  return next;
}

/**
 * Everything the site knows about its titles. The first version reads a file. When the catalog
 * outgrows it, replace this module with Postgres and pgvector: nothing else touches the data.
 */
export const catalog = {
  items,
  model: raw.model,
  size: raw.size,
  get: (id: string) => items[position.get(id) ?? -1] as Item | undefined,
  vector: (item: Item) => vectors[position.get(item.id)!],
  async add(item: Item, vector: Float32Array) {
    await saveAdded((all) => [...all.filter((a) => a.id !== item.id), { ...item, vector: pack(vector) }]);
    if (!position.has(item.id)) insert(item, vector);
  },
  /** Removes a title added from the Catalog page. Returns false for any other. */
  async remove(id: string) {
    const at = position.get(id) ?? -1;
    if (!items[at]?.added) return false;
    await saveAdded((all) => all.filter((a) => a.id !== id));
    items.splice(at, 1);
    vectors.splice(at, 1);
    position.clear();
    items.forEach((item, i) => position.set(item.id, i));
    return true;
  },
  vibeVector: (name: string) => vibeVectors[vibeData.findIndex((v) => v.name === name)],
};

export const toEntry = ({ id, type, title, year, url, blurb, vibes, links, added }: Item): Entry => ({
  id, type, title, year, url, blurb, vibes, links, added,
});
export const toTitle = ({ id, type, title, year }: Item): Title => ({ id, type, title, year });

/** Titles for the "Add a title" box. With no search text, a well-known one of each type. */
export function findTitles(query: string, count = 8): Title[] {
  const q = plain(query);
  if (!q) {
    const types: MediaType[] = ["show", "movie", "game", "book"];
    return types.flatMap((type) => {
      const top = items.filter((i) => i.type === type).sort((a, b) => b.links - a.links)[0];
      return top ? [toTitle(top)] : [];
    });
  }
  const score = (name: string) =>
    name === q ? 4 : name.startsWith(q) ? 3 : name.includes(` ${q}`) ? 2 : name.includes(q) ? 1 : 0;
  return items
    .map((item) => ({ item, score: score(plain(item.title)) }))
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score || b.item.links - a.item.links)
    .slice(0, count)
    .map((r) => toTitle(r.item));
}
