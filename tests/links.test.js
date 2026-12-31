import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createLinkRecord,
  isExpired,
  verifyOwnerKey,
  applyAnswers,
  purgeExpired,
  toClientView,
  toOwnerView,
  LINK_TTL_MS,
} from "../src/links.js";

function sampleQuestions() {
  return [
    { question: "What is the deadline?", categoryKey: "deadline" },
    { question: "What is the budget?", categoryKey: "budget" },
  ];
}

test("creates a 128-bit token and owner key, stores only the owner key's hash", () => {
  const { token, ownerKey, record } = createLinkRecord(sampleQuestions());
  assert.equal(token.length, 32); // 16 bytes hex-encoded
  assert.equal(ownerKey.length, 32);
  assert.notEqual(record.ownerKeyHash, ownerKey);
  assert.equal(record.token, token);
  assert.equal(record.questions.length, 2);
  assert.deepEqual(record.answers, {});
});

test("expires after the default 14-day TTL, not before", () => {
  const now = Date.now();
  const { record } = createLinkRecord(sampleQuestions(), { now });
  assert.equal(record.expiresAt, now + LINK_TTL_MS);
  assert.equal(isExpired(record, now), false);
  assert.equal(isExpired(record, now + LINK_TTL_MS - 1), false);
  assert.equal(isExpired(record, now + LINK_TTL_MS + 1), true);
});

test("verifyOwnerKey accepts the real key and rejects a wrong one", () => {
  const { ownerKey, record } = createLinkRecord(sampleQuestions());
  assert.equal(verifyOwnerKey(record, ownerKey), true);
  assert.equal(verifyOwnerKey(record, "0".repeat(32)), false);
  assert.equal(verifyOwnerKey(record, ""), false);
});

test("applyAnswers only stores answers for real question ids", () => {
  const { record } = createLinkRecord(sampleQuestions());
  applyAnswers(record, { 0: "June 1st", 99: "should be ignored", 1: "2000 dollars" });
  assert.equal(record.answers[0], "June 1st");
  assert.equal(record.answers[1], "2000 dollars");
  assert.equal(record.answers[99], undefined);
});

test("purgeExpired removes only expired records from the store", () => {
  const now = Date.now();
  const fresh = createLinkRecord(sampleQuestions(), { now }).record;
  const stale = createLinkRecord(sampleQuestions(), { now: now - LINK_TTL_MS - 1000 }).record;
  const store = { [fresh.token]: fresh, [stale.token]: stale };
  const removed = purgeExpired(store, now);
  assert.equal(removed, 1);
  assert.ok(store[fresh.token]);
  assert.ok(!store[stale.token]);
});

test("client view never exposes the owner key or its hash", () => {
  const { record } = createLinkRecord(sampleQuestions());
  const view = toClientView(record);
  assert.equal(view.ownerKeyHash, undefined);
  assert.equal(view.ownerKey, undefined);
  assert.ok(Array.isArray(view.questions));
});

test("owner view includes answers but never the key or hash", () => {
  const { record } = createLinkRecord(sampleQuestions());
  applyAnswers(record, { 0: "June 1st" });
  const view = toOwnerView(record);
  assert.equal(view.ownerKeyHash, undefined);
  assert.equal(view.answers[0], "June 1st");
});
