import assert from "node:assert/strict";
import { test } from "node:test";
import { Limiter, Recent } from "./limits.ts";

test("blocks after the limit, per visitor, and frees up later", () => {
  const limit = new Limiter(2, 1000);
  assert.equal(limit.take("a", 0), true);
  assert.equal(limit.take("a", 10), true);
  assert.equal(limit.take("a", 20), false);
  assert.equal(limit.take("b", 20), true);
  assert.equal(limit.take("a", 1005), true);
});

test("blocked attempts don't extend the wait", () => {
  const limit = new Limiter(1, 1000);
  limit.take("a", 0);
  assert.equal(limit.take("a", 900), false);
  assert.equal(limit.take("a", 1001), true);
});

test("forgets the oldest answer first", () => {
  const recent = new Recent<number>(2);
  recent.set("a", 1);
  recent.set("b", 2);
  recent.set("c", 3);
  assert.equal(recent.get("a"), undefined);
  assert.equal(recent.get("c"), 3);
});
