import assert from "node:assert/strict";
import { test } from "node:test";
import { articleFromLink, cleanTitle, guessType, storyText, typeFromIntro } from "./wiki-text.ts";

test("guesses the type from a short description", () => {
  assert.equal(guessType("American science fiction thriller TV series"), "show");
  assert.equal(guessType("2009 film based on the novel by Cormac McCarthy"), "movie");
  assert.equal(guessType("2011 television film"), "movie");
  assert.equal(guessType("2020 video game"), "game");
  assert.equal(guessType("2006 novel by American author Cormac McCarthy"), "book");
});

test("knows pages that cover several titles", () => {
  assert.equal(guessType("2006 video games"), "game");
  assert.equal(guessType("Series of fantasy films"), "movie");
  assert.equal(guessType("Tragedy by William Shakespeare"), "book");
  assert.equal(guessType("2021 comedy special by Bo Burnham"), "movie");
  assert.equal(guessType("Trilogy of fantasy novels"), "book");
  assert.equal(typeFromIntro("Pokémon Diamond Version and Pokémon Pearl Version are role-playing video games."), "game");
});

test("rejects people, seasons and other pages", () => {
  for (const d of ["American film director", "British adventurer and TV presenter (born 1974)", "2026 film score by Daniel Pemberton", "2021 video game awards ceremony", "Season of television series", "Topics referred to by the same term", "Fictional character from the TV series", ""]) {
    assert.equal(guessType(d), null, d);
  }
});

test("falls back to the opening words", () => {
  assert.equal(typeFromIntro("Dark (stylized) is a German science fiction television series. It ran."), "show");
  assert.equal(typeFromIntro("Paris is the capital of France."), null);
  assert.equal(typeFromIntro("Tom Hanks is an American actor and filmmaker."), null);
});

test("keeps the introduction and the first story section", () => {
  const text = storyText("Intro.\n== Cast ==\nPeople.\n== Plot ==\nA thing happens.\n=== Later ===\nMore.\n== Themes ==\nNo.");
  assert.equal(text, "Intro.\n\nA thing happens.\nMore.");
});

test("cleans labels and reads links", () => {
  assert.equal(cleanTitle("Severance (TV series)"), "Severance");
  assert.equal(cleanTitle("Dune"), "Dune");
  assert.equal(articleFromLink("https://en.wikipedia.org/wiki/The_Bear_(TV_series)#Cast"), "The Bear (TV series)");
  assert.equal(articleFromLink("the bear"), null);
});
