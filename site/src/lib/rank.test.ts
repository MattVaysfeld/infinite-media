import assert from "node:assert/strict";
import { test } from "node:test";
import { best, blend, keywordScores, shares, shuffle, standardize } from "./rank.ts";

const prompt = [0.9, 0.5, 0.1];
const vibe = [0.01, 0.02, 0.09];
const list = [0.2, 0.9, 0.2];

test("blank inputs are ignored and the rest share the decision", () => {
  assert.deepEqual(shares([null, vibe, list], [60, 60, 60]), [0, 0.5, 0.5]);
  assert.deepEqual(blend([prompt, null, null], [60, 60, 60]), standardize(prompt));
});

test("a blank input can't change the result, whatever its slider says", () => {
  assert.deepEqual(blend([prompt, null, list], [50, 0, 50]), blend([prompt, null, list], [50, 100, 50]));
});

test("an input turned off is ignored", () => {
  assert.deepEqual(blend([prompt, vibe, null], [60, 0, 60]), standardize(prompt));
});

test("nothing to go on means random", () => {
  assert.equal(blend([null, null, null], [60, 60, 60]), null);
  assert.equal(blend([prompt, vibe, list], [0, 0, 0]), null);
});

test("moving a slider up changes which title wins", () => {
  const winner = (w: number[]) => best(blend([prompt, vibe, list], w)!, 1)[0];
  assert.equal(winner([100, 10, 10]), 0);
  assert.equal(winner([10, 100, 10]), 2);
  assert.equal(winner([10, 10, 100]), 1);
});

test("equal sliders give small-number inputs an equal say", () => {
  const big = blend([prompt, vibe, null], [50, 50, 0])!;
  const scaled = blend([prompt, vibe.map((v) => v * 1000), null], [50, 50, 0])!;
  big.forEach((v, i) => assert.ok(Math.abs(v - scaled[i]) < 1e-9));
});

test("identical scores don't cause a division by zero", () => {
  assert.deepEqual(standardize([3, 3, 3]), [0, 0, 0]);
});

test("keyword search finds matches and gives up when there are none", () => {
  const texts = ["A heist in a dream", "A farm in the country", "A dream about a farm"];
  assert.equal(best(keywordScores("a dream heist", texts)!, 1)[0], 0);
  assert.equal(keywordScores("something with zebras", texts), null);
});

test("shuffle keeps every item", () => {
  assert.deepEqual(shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
});
