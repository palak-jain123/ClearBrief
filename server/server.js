import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve, extname, normalize, sep } from "node:path";

import { sortRequest } from "../src/sorter.js";
import { callAiModel, validateAiItems } from "../src/aiParse.js";
import {
  createLinkRecord,
  isExpired,
  verifyOwnerKey,
  applyAnswers,
  purgeExpired,
  toClientView,
  toOwnerView,
} from "../src/links.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(__dirname);
const PUBLIC_DIR = join(ROOT, "public");
const SRC_DIR = join(ROOT, "src");
const TEMPLATES_DIR = join(ROOT, "templates");
// On most hosts this is a normal writable project-relative folder. Some
// hosts (e.g. serverless platforms) only allow writes under a temp
// directory, so DATA_DIR is overridable via an env var for those deploys -
// see KNOWN_LIMITS.md for what that means for link persistence there.
const DATA_DIR = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : join(ROOT, "data");
const LINKS_FILE = join(DATA_DIR, "links.json");

const ENABLE_AI = process.env.ENABLE_AI === "true";
const AI_API_KEY = process.env.AI_API_KEY || "";
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ---- data/links.json persistence -----------------------------------------
//
// On a read-only deployment (no writable DATA_DIR configured) this degrades
// to an in-memory store instead of crashing the whole server: every route
// unrelated to client-answer-links must keep working regardless of whether
// this directory is writable. See KNOWN_LIMITS.md.

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function loadLinks() {
  try {
    ensureDataDir();
    if (!existsSync(LINKS_FILE)) return {};
    return JSON.parse(readFileSync(LINKS_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveLinks(store) {
  try {
    ensureDataDir();
    writeFileSync(LINKS_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. a serverless deployment with no DATA_DIR
    // override) - the in-memory store for this warm instance still works,
    // it just won't survive a cold start. Never let this take the rest of
    // the server down.
  }
}

let linkStore = loadLinks();

function purgeAndSave() {
  const removed = purgeExpired(linkStore);
  if (removed > 0) saveLinks(linkStore);
  return removed;
}

// ---- small helpers ----------------------------------------------------

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req, limitBytes = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const text = await readBody(req);
  if (!text) return {};
  return JSON.parse(text);
}

async function serveStatic(req, res, baseDir, urlPath) {
  const safePath = normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = join(baseDir, safePath);
  if (!filePath.startsWith(baseDir + sep) && filePath !== baseDir) {
    sendJson(res, 403, { ok: false, error: "forbidden" });
    return true;
  }
  try {
    const data = await readFile(filePath);
    const ext = extname(filePath);
    res.writeHead(200, { "content-type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

// ---- route handlers -----------------------------------------------------

async function handleAiParse(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { ok: false, error: "invalid JSON body" });
  }
  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) return sendJson(res, 400, { ok: false, error: "text is required" });

  if (!ENABLE_AI || !AI_API_KEY) {
    return sendJson(res, 200, {
      ok: true,
      source: "rules",
      message: "AI parsing is disabled, so these are the rule-based results.",
      items: sortRequest(text).items,
    });
  }

  try {
    const rawItems = await callAiModel(text, { apiKey: AI_API_KEY, model: process.env.AI_MODEL });
    const items = validateAiItems(rawItems, text);
    return sendJson(res, 200, {
      ok: true,
      source: "ai",
      message: "AI suggestions - review and accept each one before it counts as confirmed.",
      items,
    });
  } catch (err) {
    return sendJson(res, 200, {
      ok: true,
      source: "rules",
      message: `AI parsing failed (${err.message}), so these are the rule-based results instead.`,
      items: sortRequest(text).items,
    });
  }
}

async function handleCreateLink(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { ok: false, error: "invalid JSON body" });
  }
  const questions = Array.isArray(body.questions) ? body.questions : [];
  if (questions.length === 0) return sendJson(res, 400, { ok: false, error: "questions must be a non-empty array" });

  const { token, ownerKey, record } = createLinkRecord(questions);
  linkStore[token] = record;
  saveLinks(linkStore);

  sendJson(res, 201, {
    ok: true,
    token,
    ownerKey,
    url: `/clarify.html?token=${token}`,
    ownerUrl: `/clarify.html?token=${token}&ownerKey=${ownerKey}`,
    expiresAt: record.expiresAt,
    note: "Save the owner key now - it is shown only once and cannot be recovered.",
  });
}

function getLinkOr404(res, token) {
  purgeAndSave(); // lazy purge on every read, in addition to the startup/hourly sweep
  const record = linkStore[token];
  if (!record || isExpired(record)) {
    sendJson(res, 404, { ok: false, error: "link not found or expired" });
    return null;
  }
  return record;
}

async function handleGetLink(req, res, token) {
  const record = getLinkOr404(res, token);
  if (!record) return;
  sendJson(res, 200, { ok: true, link: toClientView(record) });
}

async function handleGetLinkAnswersForOwner(req, res, token, ownerKey) {
  const record = getLinkOr404(res, token);
  if (!record) return;
  if (!verifyOwnerKey(record, ownerKey)) {
    return sendJson(res, 403, { ok: false, error: "invalid owner key" });
  }
  sendJson(res, 200, { ok: true, link: toOwnerView(record) });
}

async function handlePostAnswers(req, res, token) {
  const record = getLinkOr404(res, token);
  if (!record) return;
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { ok: false, error: "invalid JSON body" });
  }
  applyAnswers(record, body.answers || {});
  saveLinks(linkStore);
  sendJson(res, 200, { ok: true, message: "Answers saved." });
}

async function handleDeleteLink(req, res, token, ownerKey) {
  const record = linkStore[token];
  if (!record) return sendJson(res, 404, { ok: false, error: "link not found" });
  if (!verifyOwnerKey(record, ownerKey)) {
    return sendJson(res, 403, { ok: false, error: "invalid owner key" });
  }
  delete linkStore[token];
  saveLinks(linkStore);
  sendJson(res, 200, { ok: true, message: "Link and its data were deleted." });
}

// ---- router ---------------------------------------------------------------

/**
 * The entire request router, as a plain (req, res) => Promise<void> function
 * with the same signature Node's http.createServer() callback uses. Kept
 * separate from createServer() so it can also be exported as a serverless
 * function entry point (see api/index.js) without needing its own copy of
 * the routing logic.
 */
export async function requestHandler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;

    if (path === "/api/ai-parse" && req.method === "POST") {
      return await handleAiParse(req, res);
    }

    if (path === "/api/links" && req.method === "POST") {
      return await handleCreateLink(req, res);
    }

    let m = path.match(/^\/api\/links\/([a-f0-9]{32})$/);
    if (m && req.method === "GET") {
      const ownerKey = url.searchParams.get("ownerKey");
      if (ownerKey) return await handleGetLinkAnswersForOwner(req, res, m[1], ownerKey);
      return await handleGetLink(req, res, m[1]);
    }
    if (m && req.method === "DELETE") {
      const ownerKey = url.searchParams.get("ownerKey") || (await readJsonBody(req).catch(() => ({}))).ownerKey;
      return await handleDeleteLink(req, res, m[1], ownerKey);
    }

    m = path.match(/^\/api\/links\/([a-f0-9]{32})\/answers$/);
    if (m && req.method === "POST") {
      return await handlePostAnswers(req, res, m[1]);
    }

    if (path === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, enableAi: ENABLE_AI });
    }

    // Static files
    if (req.method === "GET" || req.method === "HEAD") {
      if (path.startsWith("/src/")) {
        if (await serveStatic(req, res, SRC_DIR, path.slice("/src".length))) return;
      }
      if (path.startsWith("/templates/")) {
        if (await serveStatic(req, res, TEMPLATES_DIR, path.slice("/templates".length))) return;
      }
      const publicPath = path === "/" ? "/index.html" : path;
      if (await serveStatic(req, res, PUBLIC_DIR, publicPath)) return;
    }

    sendJson(res, 404, { ok: false, error: "not found" });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
}

export function createServer() {
  return http.createServer(requestHandler);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  purgeAndSave();
  setInterval(purgeAndSave, 60 * 60 * 1000).unref();

  const server = createServer();
  server.listen(PORT, () => {
    console.log(`ClearBrief server listening on http://localhost:${PORT}`);
    console.log(`AI parsing: ${ENABLE_AI ? "enabled" : "disabled (set ENABLE_AI=true and AI_API_KEY to turn on)"}`);
  });
}
