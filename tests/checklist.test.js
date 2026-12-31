import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, findCategory, getCategory } from "../src/checklist.js";

test("defines exactly the seven required categories", () => {
  const keys = CATEGORIES.map((c) => c.key).sort();
  assert.deepEqual(keys, [
    "budget",
    "contactHosting",
    "contentOwner",
    "deadline",
    "definitionOfDone",
    "features",
    "scope",
  ].sort());
});

test("every category has a missing-question", () => {
  for (const c of CATEGORIES) {
    assert.ok(typeof c.missingQuestion === "string" && c.missingQuestion.length > 0, c.key);
  }
});

test("findCategory matches scope keywords", () => {
  const cat = findCategory("we need a 5 page website");
  assert.equal(cat.key, "scope");
});

test("findCategory returns null when nothing matches", () => {
  assert.equal(findCategory("xyzzy plugh"), null);
});

test("getCategory looks up by key", () => {
  assert.equal(getCategory("budget").label, "Budget");
  assert.equal(getCategory("nope"), null);
});
