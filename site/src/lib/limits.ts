/**
 * Simple usage limits, kept in memory. Good enough for development and one server.
 * Before launch, move the counts to shared storage: on Vercel each server has its own memory.
 */
export class Limiter {
  private hits = new Map<string, number[]>();
  private readonly max: number;
  private readonly windowMs: number;

  constructor(max: number, windowMs: number) {
    this.max = max;
    this.windowMs = windowMs;
  }

  /** Counts one use. Returns false when the limit has been reached. */
  take(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    const allowed = recent.length < this.max;
    if (allowed) recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.hits.delete(this.hits.keys().next().value!);
    return allowed;
  }
}

/** Who is asking, for per-visitor limits. */
export const visitorOf = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** Remembers recent answers and forgets the oldest first. */
export class Recent<T> {
  private items = new Map<string, T>();
  private readonly max: number;

  constructor(max: number) {
    this.max = max;
  }

  get(key: string) {
    return this.items.get(key);
  }

  set(key: string, value: T) {
    this.items.delete(key);
    this.items.set(key, value);
    if (this.items.size > this.max) this.items.delete(this.items.keys().next().value!);
  }
}
