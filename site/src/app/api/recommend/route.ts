import { Limiter, visitorOf } from "@/lib/limits";
import { MAX_EXTRAS, MAX_LIST, MAX_PROMPT, TYPE_NAME, TYPES, VIBES, type Listed, type RecommendRequest, type Weights } from "@/lib/media";
import { recommend } from "@/lib/recommend";

const perVisitor = new Limiter(12, 60_000);

const ids = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && /^Q\d{1,12}$/.test(v)).slice(0, MAX_LIST) : [];

/** Titles from outside the catalog. The browser sends these, so check every part. */
const extras = (value: unknown): Listed[] =>
  (Array.isArray(value) ? value.slice(0, MAX_EXTRAS) : []).flatMap((v) =>
    typeof v?.id === "string" && /^Q\d{1,12}$/.test(v.id)
    && typeof v.title === "string" && typeof v.type === "string" && Object.hasOwn(TYPE_NAME, v.type)
    && typeof v.vector === "string" && /^[A-Za-z0-9+/]{1,4000}={0,2}$/.test(v.vector)
      ? [{ id: v.id, type: v.type, title: v.title.replace(/\s+/g, " ").slice(0, 150), year: null, vector: v.vector }]
      : []);

/** Accept only what the page can send, in a fixed order so repeat searches can be reused. */
function read(body: unknown): RecommendRequest | null {
  if (typeof body !== "object" || !body) return null;
  const b = body as Record<string, unknown>;
  const type = TYPES.find((t) => t.id === b.type)?.id;
  const weights = Array.isArray(b.weights) && b.weights.length === 3 ? b.weights.map(Number) : null;
  if (!type || !weights?.every((w) => w >= 0 && w <= 100)) return null;
  return {
    type,
    prompt: typeof b.prompt === "string" ? b.prompt.replace(/\s+/g, " ").trim().slice(0, MAX_PROMPT) : "",
    vibes: Array.isArray(b.vibes) ? VIBES.filter((v) => (b.vibes as unknown[]).includes(v)) : [],
    list: ids(b.list).sort(),
    extras: extras(b.extras),
    weights: weights as Weights,
    exclude: ids(b.exclude).sort(),
  };
}

export async function POST(request: Request) {
  const ask = read(await request.json().catch(() => null));
  if (!ask) return Response.json({ error: "That search didn't look right. Reload the page and try again." }, { status: 400 });
  if (!perVisitor.take(visitorOf(request))) {
    return Response.json({ error: "That's a lot of searches. Wait a minute, then try again." }, { status: 429 });
  }
  return Response.json(await recommend(ask));
}
