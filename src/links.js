import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

export const LINK_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function hashKey(key) {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

/**
 * Builds a new client-answer-link record. The token (128-bit random hex)
 * is the link's own identifier/secret - whoever holds it can view the
 * questions and submit answers. The owner key is a second, separate
 * 128-bit secret: only its SHA-256 hash is stored, so it can be verified
 * later but never recovered - it is shown to the owner exactly once, at
 * creation time, by the caller.
 */
export function createLinkRecord(questions, { ttlMs = LINK_TTL_MS, now = Date.now() } = {}) {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("questions must be a non-empty array");
  }
  const token = randomBytes(16).toString("hex");
  const ownerKey = randomBytes(16).toString("hex");
  const record = {
    token,
    ownerKeyHash: hashKey(ownerKey),
    createdAt: now,
    expiresAt: now + ttlMs,
    questions: questions.map((q, i) => ({ id: i, question: String(q.question ?? q), categoryKey: q.categoryKey ?? null })),
    answers: {},
  };
  return { token, ownerKey, record };
}

export function isExpired(record, now = Date.now()) {
  return typeof record.expiresAt === "number" && record.expiresAt <= now;
}

export function verifyOwnerKey(record, ownerKey) {
  if (typeof ownerKey !== "string" || ownerKey.length === 0) return false;
  const a = Buffer.from(hashKey(ownerKey), "hex");
  const b = Buffer.from(record.ownerKeyHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Merges client-submitted answers into a record's `answers` map, keyed by
 * question id. Only accepts answers for question ids that actually exist
 * on the record, and only stores what was typed - nothing else.
 */
export function applyAnswers(record, answers) {
  if (typeof answers !== "object" || answers === null) return record;
  const validIds = new Set(record.questions.map((q) => q.id));
  for (const [idStr, text] of Object.entries(answers)) {
    const id = Number(idStr);
    if (validIds.has(id) && typeof text === "string") {
      record.answers[id] = text;
    }
  }
  return record;
}

/** Removes every expired record from a token -> record store object. */
export function purgeExpired(store, now = Date.now()) {
  let removed = 0;
  for (const token of Object.keys(store)) {
    if (isExpired(store[token], now)) {
      delete store[token];
      removed++;
    }
  }
  return removed;
}

/** Strips the record down to what a client should see: no owner key, no hash. */
export function toClientView(record) {
  return {
    questions: record.questions,
    answers: record.answers,
    expiresAt: record.expiresAt,
  };
}

/** Strips the record down to what the owner should see: no secrets, but answers included. */
export function toOwnerView(record) {
  return {
    token: record.token,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    questions: record.questions,
    answers: record.answers,
  };
}
