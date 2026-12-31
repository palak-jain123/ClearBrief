import { test } from "node:test";
import assert from "node:assert/strict";
import { findVagueMatches } from "../src/vague.js";

test("finds a single vague word with its question", () => {
  const matches = findVagueMatches("Make it modern please.");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].word, "modern");
  assert.equal(matches[0].quote, "modern");
  assert.ok(matches[0].question.length > 0);
});

test("quote is always an exact substring of the input", () => {
  const text = "We want it ASAP, modern, simple, and clean, with some nice touches.";
  const matches = findVagueMatches(text);
  assert.ok(matches.length > 0);
  for (const m of matches) {
    assert.ok(text.includes(m.quote), `"${m.quote}" should be a substring`);
  }
});

test("prefers the longer phrase over a word it contains", () => {
  const matches = findVagueMatches("This should be easy to use for everyone.");
  const words = matches.map((m) => m.word);
  assert.ok(words.includes("easy to use"));
  assert.ok(!words.includes("easy"));
});

test("is case-insensitive but preserves original casing in the quote", () => {
  const matches = findVagueMatches("ASAP please, this is Modern.");
  assert.ok(matches.some((m) => m.quote === "ASAP"));
  assert.ok(matches.some((m) => m.quote === "Modern"));
});

test("returns no matches for concrete, non-vague text", () => {
  const matches = findVagueMatches("Build a 5 page website launching on June 10.");
  assert.equal(matches.length, 0);
});

test("handles empty input", () => {
  assert.deepEqual(findVagueMatches(""), []);
});

test("does not match vague words inside unrelated longer words", () => {
  const matches = findVagueMatches("The goods are in the warehouse.");
  assert.equal(matches.length, 0);
});
