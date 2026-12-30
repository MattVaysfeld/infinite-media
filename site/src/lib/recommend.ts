import "server-only";
import { createHash } from "node:crypto";
import { catalog, unpack, type Item } from "./catalog";
import { choose, embedPrompt } from "./gemini";
import { Recent } from "./limits";
import { SHOWN, type Pick, type RecommendRequest, type RecommendResponse, type Title } from "./media";
import { best, blend, dot, keywordScores, shares, shuffle, standardize } from "./rank";

/** How many close matches the AI chooses from, and how many it returns: five plus three spares. */
const SHORTLIST = 30;
const RETURNED = SHOWN + 3;
const answers = new Recent<RecommendResponse>(300);

const toPick = ({ id, type, title, year, url, blurb, vibes }: Item, why: string): Pick => ({
  id, type, title, year, url, blurb, vibes, why,
});
const join = (parts: string[]) =>
  parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/** Titles that feel like the chosen vibes: half how they read, half the vibes they're tagged with. */
function vibeScores(pool: Item[], vibes: string[]): number[] {
  const reads = standardize(
    pool.map((i) => vibes.reduce((s, v) => s + dot(catalog.vector(i), catalog.vibeVector(v)), 0)),
  );
  const tagged = standardize(pool.map((i) => vibes.filter((v) => i.vibes.includes(v)).length / vibes.length));
  return reads.map((r, i) => r + tagged[i]);
}

type Liked = { item: Title; vector: Float32Array };

/** The visitor's list with embeddings: ours when we have them, otherwise the ones their browser kept. */
function readList(ask: RecommendRequest): Liked[] {
  const ours = ask.list.flatMap((id) => {
    const item = catalog.get(id);
    return item ? [{ item, vector: catalog.vector(item) }] : [];
  });
  const theirs = ask.extras.flatMap((item) => {
    const vector = catalog.get(item.id) ? undefined : unpack(item.vector!, catalog.size)[0];
    return vector && Buffer.from(item.vector!, "base64").length === catalog.size ? [{ item, vector }] : [];
  });
  return [...theirs, ...ours]; // The AI reads only the first 25, and these have no other way to reach it.
}

function nearest(item: Item, list: Liked[]) {
  const scores = list.map((l) => dot(catalog.vector(item), l.vector));
  const score = Math.max(...scores);
  return { score, item: list[scores.indexOf(score)].item };
}

export async function recommend(ask: RecommendRequest): Promise<RecommendResponse> {
  const key = createHash("sha256").update(JSON.stringify(ask)).digest("base64");
  const known = answers.get(key);
  if (known) return known;

  const list = readList(ask);
  const hidden = new Set([...ask.list, ...ask.exclude]);
  const pool = catalog.items.filter((i) => (ask.type === "all" || i.type === ask.type) && !hidden.has(i.id));
  const [promptWeight, vibeWeight, listWeight] = ask.weights;
  let notice: string | undefined;

  let promptScores: number[] | null = null;
  let promptReason = "its description is close to your request";
  if (ask.prompt && promptWeight && pool.length) {
    try {
      const target = await embedPrompt(ask.prompt);
      promptScores = pool.map((i) => dot(target, catalog.vector(i)));
    } catch (error) {
      console.error(error);
      promptReason = "its description shares words with your request";
      promptScores = keywordScores(ask.prompt, pool.map((i) => `${i.title} ${i.blurb} ${i.vibes.join(" ")} ${i.summary}`));
      notice = promptScores
        ? "Smart search is busy, so these match your words instead of their meaning."
        : "Smart search is busy and no titles matched your words. Try again in a minute.";
    }
  }
  const inputs = [
    promptScores,
    ask.vibes.length && vibeWeight ? vibeScores(pool, ask.vibes) : null,
    list.length && listWeight ? pool.map((i) => nearest(i, list).score) : null,
  ];
  const scores = blend(inputs, ask.weights);

  if (!scores) {
    return { picks: shuffle(pool).slice(0, RETURNED).map((i) => toPick(i, "Picked at random, since there was nothing to go on.")), random: true, notice };
  }

  const shortlist = best(scores, SHORTLIST).map((i) => pool[i]);
  const usedVibes = inputs[1] ? ask.vibes : [];
  const usedList = inputs[2] ? list : [];
  const plainWhy = (item: Item) => {
    const shared = usedVibes.filter((v) => item.vibes.includes(v)).map((v) => v.toLowerCase());
    const reasons = [
      shared.length && `it feels ${join(shared)}`,
      usedList.length && `it's similar to ${nearest(item, usedList).item.title} from your list`,
      inputs[0] && promptReason,
    ].filter((r) => typeof r === "string");
    return reasons.length ? `Chosen because ${join(reasons.slice(0, 2))}.` : "A looser match for the vibe you chose.";
  };

  let chosen: Pick[] = [];
  let explained = true;
  try {
    const replies = await choose({
      prompt: inputs[0] ? ask.prompt : "",
      vibes: usedVibes,
      list: usedList.map((l) => l.item),
      shares: shares(inputs, ask.weights),
      options: shortlist,
      count: Math.min(RETURNED, shortlist.length),
    });
    // The AI may only choose titles it was given, once each.
    for (const { id, why } of replies) {
      const item = shortlist.find((i) => i.id === id);
      if (item && why.trim() && !chosen.some((c) => c.id === id)) chosen.push(toPick(item, why.trim().slice(0, 240)));
    }
  } catch (error) {
    console.error(error);
    chosen = [];
  }
  if (!chosen.length) {
    explained = false;
    notice ??= "AI explanations are busy, so these are the closest matches from the search.";
  }
  const rest = shortlist.filter((i) => !chosen.some((c) => c.id === i.id)).map((i) => toPick(i, plainWhy(i)));
  const result = { picks: [...chosen, ...rest].slice(0, RETURNED), random: false, notice };
  if (explained && !notice) answers.set(key, result);
  return result;
}
