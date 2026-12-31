import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAiResponseText, validateAiItems, callAiModel } from "../src/aiParse.js";

test("parses a bare JSON array", () => {
  const items = parseAiResponseText('[{"status":"CONFIRMED","quote":"5 pages"}]');
  assert.equal(items.length, 1);
});

test("parses JSON fenced in a markdown code block", () => {
  const raw = 'Here you go:\n```json\n[{"status":"UNCLEAR","quote":"modern"}]\n```';
  const items = parseAiResponseText(raw);
  assert.equal(items.length, 1);
  assert.equal(items[0].quote, "modern");
});

test("parses an {items: [...]} wrapper object", () => {
  const items = parseAiResponseText('{"items":[{"status":"MISSING","quote":""}]}');
  assert.equal(items.length, 1);
});

test("throws on unparsable text so the caller can fall back to rules", () => {
  assert.throws(() => parseAiResponseText("not json at all"));
});

test("validateAiItems drops any item whose quote is not a substring of the source", () => {
  const source = "Build a 5 page website by June.";
  const items = [
    { status: "CONFIRMED", categoryKey: "scope", quote: "5 page" },
    { status: "CONFIRMED", categoryKey: "scope", quote: "10 page" }, // fabricated, must be dropped
    { status: "UNCLEAR", categoryKey: "deadline", quote: "soon" }, // not in source, must be dropped
  ];
  const clean = validateAiItems(items, source);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].quote, "5 page");
});

test("validateAiItems allows an empty quote only for MISSING items", () => {
  const source = "Build a website.";
  const items = [
    { status: "MISSING", categoryKey: "budget", quote: "" },
    { status: "CONFIRMED", categoryKey: "budget", quote: "" },
  ];
  const clean = validateAiItems(items, source);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].status, "MISSING");
});

test("validateAiItems rejects unknown status and category values", () => {
  const source = "Build a website.";
  const items = [
    { status: "GUESSED", categoryKey: "scope", quote: "website" },
    { status: "CONFIRMED", categoryKey: "not-a-real-category", quote: "website" },
  ];
  const clean = validateAiItems(items, source);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].categoryKey, null);
});

test("every surviving item is marked suggested so the UI can show it as unconfirmed", () => {
  const source = "Build a website.";
  const clean = validateAiItems([{ status: "CONFIRMED", categoryKey: "scope", quote: "website" }], source);
  assert.equal(clean[0].suggested, true);
});

test("callAiModel throws immediately when no API key is configured", async () => {
  await assert.rejects(() => callAiModel("hello", { apiKey: "" }));
});

test("callAiModel parses a mocked successful provider response", async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ content: [{ text: '[{"status":"CONFIRMED","categoryKey":"scope","quote":"hello"}]' }] }),
  });
  const items = await callAiModel("hello", { apiKey: "test-key", fetchImpl });
  assert.equal(items.length, 1);
  assert.equal(items[0].quote, "hello");
});

test("callAiModel throws on a non-ok provider response", async () => {
  const fetchImpl = async () => ({ ok: false, status: 500 });
  await assert.rejects(() => callAiModel("hello", { apiKey: "test-key", fetchImpl }));
});
