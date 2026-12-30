/** The math behind the sliders. No network or data here, so it's easy to test. */

export const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

/** Rescale to an average of 0 and a spread of 1, so no input wins just by using bigger numbers. */
export function standardize(values: number[]): number[] {
  const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const spread = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length || 1));
  return values.map((v) => (spread > 1e-9 ? (v - mean) / spread : 0));
}

/**
 * How much of the decision each input gets. Blank inputs (null) and inputs turned off get none,
 * and the rest add up to 1.
 */
export function shares(inputs: (number[] | null)[], weights: readonly number[]): number[] {
  const used = inputs.map((scores, i) => (scores ? Math.max(0, weights[i]) : 0));
  const total = used.reduce((a, b) => a + b, 0);
  return used.map((w) => (total ? w / total : 0));
}

/** One score per title, or null when there's nothing to go on and picks should be random. */
export function blend(inputs: (number[] | null)[], weights: readonly number[]): number[] | null {
  const share = shares(inputs, weights);
  if (!share.some(Boolean)) return null;
  const active = inputs.flatMap((scores, i) =>
    scores && share[i] ? [{ scores: standardize(scores), share: share[i] }] : [],
  );
  return active[0].scores.map((_, t) => active.reduce((sum, a) => sum + a.scores[t] * a.share, 0));
}

/** Positions of the best scores, highest first. */
export const best = (scores: number[], count: number) =>
  scores
    .map((_, i) => i)
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, count);

export function shuffle<T>(items: T[], random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const COMMON = new Set(
  "a an and are as at be but by for from i in is it like me my of on or so some something that the then this to want with".split(" "),
);
export const words = (text: string) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 1 && !COMMON.has(w));

/** Plain word matching, used when Gemini can't be reached. Rarer words count more. */
export function keywordScores(prompt: string, texts: string[]): number[] | null {
  const asked = [...new Set(words(prompt))];
  const docs = texts.map((t) => new Set(words(t)));
  const worth = asked.map((w) => {
    const seen = docs.filter((d) => d.has(w)).length;
    return seen ? Math.log(1 + docs.length / seen) : 0;
  });
  if (!worth.some(Boolean)) return null;
  return docs.map((d) => asked.reduce((sum, w, i) => sum + (d.has(w) ? worth[i] : 0), 0));
}
