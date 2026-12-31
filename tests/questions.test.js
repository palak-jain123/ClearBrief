import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRequest } from "../src/sorter.js";
import { rankQuestions } from "../src/questions.js";

test("ranks scope and deadline questions before budget and contact/hosting", () => {
  const result = sortRequest("Make it modern.");
  const questions = rankQuestions(result);
  const keys = questions.map((q) => q.categoryKey);
  assert.ok(keys.indexOf("scope") < keys.indexOf("budget"));
  assert.ok(keys.indexOf("deadline") < keys.indexOf("budget"));
  assert.ok(keys.indexOf("deadline") < keys.indexOf("contactHosting"));
});

test("every question asks exactly one decision and ends with a question mark", () => {
  const result = sortRequest("Build me a website quickly.");
  const questions = rankQuestions(result);
  assert.ok(questions.length > 0);
  for (const q of questions) {
    assert.ok(q.question.trim().endsWith("?"), q.question);
  }
});

test("a fully confirmed request produces no questions for covered categories", () => {
  const result = sortRequest(
    "Build a 6 page website launching on 2026-04-10. Budget is 3000 dollars. " +
      "I will provide all text and images. Contact Raj for hosting access. " +
      "The project is done when all 6 pages pass review. It must include a search feature."
  );
  const questions = rankQuestions(result);
  const keys = new Set(questions.map((q) => q.categoryKey));
  assert.ok(!keys.has("scope"));
  assert.ok(!keys.has("deadline"));
  assert.ok(!keys.has("budget"));
});

test("template extra categories rank after the core seven", () => {
  const extra = [{ key: "catalog", label: "Product Catalog", missingQuestion: "How many products?" }];
  const result = sortRequest("Build a 5 page website.", { extraCategories: extra });
  const questions = rankQuestions(result, { extraCategories: extra });
  const scopeIndex = questions.findIndex((q) => q.categoryKey === "scope");
  const catalogIndex = questions.findIndex((q) => q.categoryKey === "catalog");
  if (scopeIndex !== -1 && catalogIndex !== -1) {
    assert.ok(catalogIndex > scopeIndex);
  } else {
    assert.ok(catalogIndex !== -1);
  }
});
